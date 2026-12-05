import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SUN, PLANETS, MOONS, ASTEROIDS, SATURN_RING_KM, type Body, type Moon } from '../data/bodies';
import { KM, DAY_MS, DEG, centuriesSinceJ2000 } from '../astro/constants';
import { driftFromDrawnOrbit, elementsAt, keplerPosition, meanAnomalyDeg } from '../astro/kepler';
import { meridianAngle, poleFrame } from '../astro/rotation';
import { moonFacing, moonOffset } from '../astro/moonOrbit';
import { lunarFacing, moonFromEarth } from '../astro/lunarTheory';
import { sunlightFraction } from '../astro/eclipse';
import type { View } from '../view';
import { SUNLIGHT_IRRADIANCE, bodyMaterial } from './materials';
import { createAtmosphere, type AtmosphereShell } from './atmosphere';
import { createSunSurface } from './sunSurface';
import { lumpySphere, saturnRing, earthClouds } from './bodyMeshes';
import { makeLabel } from './labels';
import { SITES, type Site } from '../data/sites';
import { orbitLine, redrawOrbit, pathLine, tracePath } from './orbitLines';
import type { PreciseLine } from './floatingOrigin';
import type { TextureLoader } from './textures';
import { createShadows, type Shadows } from './shadows';

/** A body as placed in the scene. */
export interface SceneBody {
  body: Body;
  /** Scene units. */
  radius: number;
  label: CSS2DObject;
  /** World position of the body's centre. */
  position(out: THREE.Vector3): THREE.Vector3;
  /** False while its layer is switched off (e.g. "Show asteroids"). */
  isShown(): boolean;
  /** Attach something that moves with the body, e.g. a glow sprite. */
  attach(object: THREE.Object3D): void;
}

interface SceneMoon extends SceneBody {
  moon: Moon;
  orbit: THREE.LineLoop;
  orbitTracedAt: number; // simulated ms the path was traced around
}

/** Scene-graph parts of a body; private to this file. */
interface BodyParts {
  anchor: THREE.Object3D; // at the body's centre; moves along the orbit
  tilt: THREE.Object3D; // turns local y to the body's north pole
  mesh: THREE.Mesh; // spins about the pole
}

export interface SolarSystem {
  sun: SceneBody;
  planets: SceneBody[];
  /** Everything the Sun lights: planets, moons and asteroids. */
  sunlit: SceneBody[];
  byName: Map<string, SceneBody>;
  /** Toggled by "Show asteroids"; holds the large asteroids, their orbits and any added asteroid layers. */
  asteroidLayer: THREE.Group;
  /** Every orbit line, for showing and hiding. */
  orbitLines: THREE.Line[];
  /** Orbits drawn in Sun-centred coordinates, which need a floating origin to stay precise up close. */
  heliocentricOrbits: PreciseLine[];
  /** Put every body where it is, and turned how it is, at a simulated moment. */
  moveTo(simMs: number): void;
  /** Shadows and atmospheres as they look from this camera. */
  viewFrom(camera: THREE.Camera): void;
  /** Fraction of the Sun's disk visible from a point: below 1 during an eclipse. */
  sunVisibleFrom(point: THREE.Vector3): number;
  /** Labels mark bodies too small to see; moon labels wait until their orbit is visibly wide. */
  updateLabels(view: View, enabled: boolean): void;
  /** Unit vector from a site's body centre out through the site (see data/sites.ts), as it is turned now. */
  siteDirection(siteName: string, out: THREE.Vector3): THREE.Vector3;
}

const LABEL_MAX_DISK_PX = 6; // the body itself is visible from this size, so it needs no label
const MOON_LABEL_MIN_ORBIT_PX = 25; // below this the moon's label would sit on top of its planet's

const isMoon = (sceneBody: SceneBody): sceneBody is SceneMoon => 'moon' in sceneBody;

// --- Building bodies -----------------------------------------------------------

type PlaceBody = (body: Body, parent: THREE.Object3D, lumpiness?: number, material?: THREE.Material) => SceneBody & BodyParts;

function bodyBuilder(texture: TextureLoader, onLabelClick: (name: string) => void): PlaceBody {
  return (body, parent, lumpiness = 0, material = bodyMaterial(body, texture)) => {
    const radius = body.radiusKm * KM;
    const mesh = new THREE.Mesh(lumpySphere(radius, lumpiness), material);
    const tilt = new THREE.Object3D();
    if (body.rotation) {
      poleFrame(body.rotation.poleRaDeg, body.rotation.poleDecDeg, tilt.quaternion);
    }
    tilt.add(mesh);

    const label = makeLabel(body.name, `background:${body.color}`, () => onLabelClick(body.name));
    const anchor = new THREE.Object3D();
    anchor.add(tilt, label);
    parent.add(anchor);

    return {
      body,
      radius,
      label,
      anchor,
      tilt,
      mesh,
      position: (out) => anchor.getWorldPosition(out),
      isShown: () => anchor.parent?.visible ?? false,
      attach: (object) => anchor.add(object),
    };
  };
}

// --- Motion --------------------------------------------------------------------

const MAX_ORBIT_DRIFT_IN_RADII = 0.01; // redraw an orbit once its body has drifted this far off the drawn line
const MAX_TRAVEL_ALONG_ORBIT_DEG = 2; // or has left the densely drawn stretch around where it was

/** An orbit line and the moment (Julian centuries after J2000) its ellipse was drawn for. */
interface DrawnOrbit {
  body: Body;
  line: PreciseLine;
  drawnAt: number;
}

/** How far round its orbit (deg) a body has gone since its line was drawn. */
function travelSinceDrawn({ body, drawnAt }: DrawnOrbit, centuries: number): number {
  const travelled =
    meanAnomalyDeg(elementsAt(body.elements!, body.rates!, centuries)) - meanAnomalyDeg(elementsAt(body.elements!, body.rates!, drawnAt));
  return Math.abs(((((travelled + 180) % 360) + 360) % 360) - 180);
}

/**
 * Lines are drawn densely around their body, and orbital elements change slowly, so redraw an orbit once its body
 * leaves the dense stretch or drifts off the ellipse drawn earlier.
 */
function keepOrbitsUnderBodies(orbits: DrawnOrbit[], centuries: number): void {
  for (const orbit of orbits) {
    const { body } = orbit;
    const drift = driftFromDrawnOrbit(body.elements!, body.rates!, orbit.drawnAt, centuries);
    if (drift > MAX_ORBIT_DRIFT_IN_RADII * body.radiusKm * KM || travelSinceDrawn(orbit, centuries) > MAX_TRAVEL_ALONG_ORBIT_DEG) {
      redrawOrbit(orbit.line, body, centuries);
      orbit.drawnAt = centuries;
    }
  }
}

function followOrbits(bodies: (SceneBody & BodyParts)[], centuries: number): void {
  for (const { body, anchor } of bodies) {
    keplerPosition(body.elements!, body.rates!, centuries, anchor.position);
  }
}

// shortcut: moons use circular orbits with phase 0 at J2000 (not real ephemerides); swap in JPL ephemerides for exact positions.
/** Where a moon is relative to its planet's centre. */
function offsetFromParent(moon: Moon, simMs: number, out: THREE.Vector3): THREE.Vector3 {
  return moon.orbit ? moonOffset(moon.orbit, simMs, out) : moonFromEarth(simMs, out);
}

function followMoons(moons: (SceneMoon & BodyParts)[], simMs: number): void {
  for (const { moon, anchor, tilt } of moons) {
    offsetFromParent(moon, simMs, anchor.position);
    if (moon.orbit) {
      moonFacing(moon.orbit, simMs, tilt.quaternion);
    } else {
      lunarFacing(simMs, tilt.quaternion);
    }
  }
}

/** Retrace a moon's path once it has used up half of the stretch drawn ahead of it. */
function keepPathsUnderMoons(moons: SceneMoon[], simMs: number): void {
  for (const sceneMoon of moons) {
    const periodMs = sceneMoon.moon.periodDays * DAY_MS;
    if (Math.abs(simMs - sceneMoon.orbitTracedAt) > periodMs / 4) {
      tracePath(sceneMoon.orbit, (atMs, out) => offsetFromParent(sceneMoon.moon, atMs, out), simMs, periodMs);
      sceneMoon.orbitTracedAt = simMs;
    }
  }
}

function spin(bodies: (SceneBody & BodyParts)[], simMs: number): void {
  for (const { body, mesh } of bodies) {
    mesh.rotation.y = meridianAngle(body.rotation!, simMs);
  }
}

// --- Labels --------------------------------------------------------------------

const labelPos = new THREE.Vector3();

function needsLabel(sceneBody: SceneBody, view: View): boolean {
  const distance = view.distanceTo(sceneBody.position(labelPos));
  const visibleAsDisk = view.pixelsFor(sceneBody.radius, distance) >= LABEL_MAX_DISK_PX;
  const huddlesOnPlanet = isMoon(sceneBody) && view.pixelsFor(sceneBody.moon.orbitKm * KM, distance) <= MOON_LABEL_MIN_ORBIT_PX;
  return sceneBody.isShown() && !visibleAsDisk && !huddlesOnPlanet;
}

// --- Sites on surfaces -----------------------------------------------------------

const SITE_LABEL_MIN_DISK_PX = 60; // smaller than this, the site's label would sit on top of its body's

interface PlacedSite {
  site: Site;
  host: Placed;
  label: CSS2DObject;
  outwards: THREE.Vector3; // in the surface frame
}

/** The surface frame has the prime meridian on local x, north on y and east longitude towards −z (as the textures). */
function surfaceDirection(latDeg: number, lonDeg: number, out: THREE.Vector3): THREE.Vector3 {
  const lat = latDeg * DEG;
  const lon = lonDeg * DEG;
  return out.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
}

function markSites(bodies: Placed[]): PlacedSite[] {
  return SITES.map((site) => {
    const host = bodies.find((sceneBody) => sceneBody.body.name === site.body)!;
    const outwards = surfaceDirection(site.latDeg, site.lonDeg, new THREE.Vector3());
    const label = makeLabel(site.name, 'background:#fff');
    label.position.copy(outwards).multiplyScalar(host.radius);
    host.mesh.add(label);
    return { site, host, label, outwards };
  });
}

const siteWorld = new THREE.Vector3();
const towardsCamera = new THREE.Vector3();

/** Shown once its body is big on screen, and only on the side facing the camera. */
function needsSiteLabel({ host, label }: PlacedSite, view: View): boolean {
  const distance = view.distanceTo(host.position(labelPos));
  if (!host.isShown() || view.pixelsFor(host.radius, distance) < SITE_LABEL_MIN_DISK_PX) {
    return false;
  }
  label.getWorldPosition(siteWorld);
  towardsCamera.subVectors(view.camera.position, siteWorld);
  return siteWorld.sub(labelPos).dot(towardsCamera) > 0;
}

// --- Shadows -------------------------------------------------------------------

type Placed = SceneBody & BodyParts;

/** Moons shadow their planet and each other; the planet shadows its moons; Saturn and its rings shadow each other. */
function castShadowsBetween(shadows: Shadows, planets: Placed[], moons: Placed[], extras: { clouds: THREE.Mesh; ring: THREE.Mesh }): void {
  const moonsOf = (planet: Placed): Placed[] => moons.filter((moon) => (moon.body as Moon).parent === planet.body.name);

  for (const planet of planets) {
    const family = moonsOf(planet);
    for (const moon of family) {
      shadows.receive(moon.mesh.material as THREE.Material, [planet, ...family.filter((sibling) => sibling !== moon)]);
    }

    if (planet.body.name === 'Saturn') {
      const ringMaterial = extras.ring.material as THREE.MeshStandardMaterial;
      shadows.receive(ringMaterial, [planet, ...family]);
      shadows.receive(planet.mesh.material as THREE.Material, family, {
        centre: planet,
        normal: (out) => out.set(0, 1, 0).applyQuaternion(planet.tilt.quaternion),
        innerRadius: SATURN_RING_KM.inner * KM,
        outerRadius: SATURN_RING_KM.outer * KM,
        texture: ringMaterial.map!,
      });
    } else if (family.length) {
      shadows.receive(planet.mesh.material as THREE.Material, family);
    }
  }

  const earth = planets.find((planet) => planet.body.name === 'Earth')!;
  shadows.receive(extras.clouds.material as THREE.Material, moonsOf(earth));
}

// --- Atmospheres ---------------------------------------------------------------

interface SurroundedBody {
  sceneBody: SceneBody;
  shell: AtmosphereShell;
}

function wrapInAtmospheres(bodies: Placed[]): SurroundedBody[] {
  return bodies.flatMap((sceneBody) => {
    if (!sceneBody.body.atmosphere) {
      return [];
    }
    const shell = createAtmosphere(sceneBody.body.radiusKm, sceneBody.body.atmosphere, SUNLIGHT_IRRADIANCE);
    sceneBody.anchor.add(shell.mesh);
    return [{ sceneBody, shell }];
  });
}

// --- Assembly ------------------------------------------------------------------

export function createSolarSystem(scene: THREE.Scene, texture: TextureLoader, onLabelClick: (name: string) => void): SolarSystem {
  const place = bodyBuilder(texture, onLabelClick);
  const now = centuriesSinceJ2000(Date.now());

  const sunSurface = createSunSurface();
  const sun = place(SUN, scene, 0, sunSurface.material);

  const planets = PLANETS.map((planet) => place(planet, scene));
  const planetByName = new Map(planets.map((planet) => [planet.body.name, planet]));
  const earth = planetByName.get('Earth')!;
  const clouds = earthClouds(earth.radius, texture);
  earth.mesh.add(clouds);
  const ring = saturnRing(texture);
  planetByName.get('Saturn')!.tilt.add(ring);

  const moons = MOONS.map((moon) => {
    const parent = planetByName.get(moon.parent)!;
    const orbit = pathLine(parent.body.color);
    parent.anchor.add(orbit);
    return { ...place(moon, parent.anchor), moon, orbit, orbitTracedAt: -Infinity };
  });

  const asteroidLayer = new THREE.Group();
  scene.add(asteroidLayer);
  const asteroids = ASTEROIDS.map((asteroid) => place(asteroid, asteroidLayer, asteroid.lumpiness));

  const planetOrbits = PLANETS.map((planet) => orbitLine(planet, now));
  const asteroidOrbits = ASTEROIDS.map((asteroid) => orbitLine(asteroid, now, 0.18));
  scene.add(...planetOrbits.map((orbit) => orbit.line));
  asteroidLayer.add(...asteroidOrbits.map((orbit) => orbit.line));
  const drawnOrbits: DrawnOrbit[] = [
    ...PLANETS.map((body, index) => ({ body, line: planetOrbits[index], drawnAt: now })),
    ...ASTEROIDS.map((body, index) => ({ body, line: asteroidOrbits[index], drawnAt: now })),
  ];

  const sunlit = [...planets, ...moons, ...asteroids];
  const all = [sun, ...sunlit];
  const sites = markSites(all);

  const shadows = createShadows(sun.radius);
  castShadowsBetween(shadows, planets, moons, { clouds, ring });
  const atmospheres = wrapInAtmospheres([...planets, ...moons]);
  const centre = new THREE.Vector3();
  const occluders = [...planets, ...moons].map((sceneBody) => ({ sceneBody, centre: new THREE.Vector3(), radius: sceneBody.radius }));

  return {
    sun,
    planets,
    sunlit,
    asteroidLayer,
    byName: new Map(all.map((sceneBody) => [sceneBody.body.name, sceneBody])),
    orbitLines: [
      ...planetOrbits.map((orbit) => orbit.line),
      ...moons.map((moon) => moon.orbit),
      ...asteroidOrbits.map((orbit) => orbit.line),
    ],
    heliocentricOrbits: [...planetOrbits, ...asteroidOrbits],

    moveTo(simMs) {
      const centuries = centuriesSinceJ2000(simMs);
      followOrbits([...planets, ...asteroids], centuries);
      keepOrbitsUnderBodies(drawnOrbits, centuries);
      followMoons(moons, simMs);
      sunSurface.moveTo(simMs);
      keepPathsUnderMoons(moons, simMs);
      spin([sun, ...planets, ...asteroids], simMs);
    },

    viewFrom(camera) {
      shadows.updateFor(camera);
      for (const { sceneBody, shell } of atmospheres) {
        shell.updateFor(camera, sceneBody.position(centre));
      }
    },

    sunVisibleFrom(point) {
      for (const occluder of occluders) {
        occluder.sceneBody.position(occluder.centre);
      }
      return sunlightFraction(point, sun.radius, occluders);
    },

    updateLabels(view, enabled) {
      for (const sceneBody of all) {
        sceneBody.label.visible = enabled && needsLabel(sceneBody, view);
      }
      for (const placed of sites) {
        placed.label.visible = enabled && needsSiteLabel(placed, view);
      }
    },

    siteDirection(siteName, out) {
      const { host, outwards } = sites.find((placed) => placed.site.name === siteName)!;
      return out.copy(outwards).applyQuaternion(host.mesh.getWorldQuaternion(new THREE.Quaternion()));
    },
  };
}
