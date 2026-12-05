import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SUN, PLANETS, MOONS, ASTEROIDS, type Body, type Moon } from '../data/bodies';
import { KM, DEG, centuriesSinceJ2000 } from '../astro/constants';
import { driftFromDrawnOrbit, keplerPosition } from '../astro/kepler';
import { meridianAngle, poleFrame } from '../astro/rotation';
import type { View } from '../view';
import { bodyMaterial } from './materials';
import { lumpySphere, saturnRing, earthClouds } from './bodyMeshes';
import { makeLabel } from './labels';
import { orbitLine, redrawOrbit, circleLine } from './orbitLines';
import type { PreciseLine } from './floatingOrigin';
import type { TextureLoader } from './textures';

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
  /** Labels mark bodies too small to see; moon labels wait until their orbit is visibly wide. */
  updateLabels(view: View, enabled: boolean): void;
}

const LABEL_MAX_DISK_PX = 6; // the body itself is visible from this size, so it needs no label
const MOON_LABEL_MIN_ORBIT_PX = 25; // below this the moon's label would sit on top of its planet's

const isMoon = (sceneBody: SceneBody): sceneBody is SceneMoon => 'moon' in sceneBody;

// --- Building bodies -----------------------------------------------------------

type PlaceBody = (body: Body, parent: THREE.Object3D, lumpiness?: number) => SceneBody & BodyParts;

function bodyBuilder(texture: TextureLoader, onLabelClick: (name: string) => void): PlaceBody {
  return (body, parent, lumpiness = 0) => {
    const radius = body.radiusKm * KM;
    const mesh = new THREE.Mesh(lumpySphere(radius, lumpiness), bodyMaterial(body, texture));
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

// Moons orbit in their parent's equatorial plane (Earth's Moon: the ecliptic).
function orbitPlane(moon: Moon, parent: SceneBody & BodyParts): THREE.Object3D {
  const plane = new THREE.Object3D();
  if (moon.parent !== 'Earth') {
    plane.quaternion.copy(parent.tilt.quaternion);
  }
  plane.rotateX(moon.inclDeg * DEG);
  parent.anchor.add(plane);
  return plane;
}

// --- Motion --------------------------------------------------------------------

const MAX_ORBIT_DRIFT_IN_RADII = 0.1; // redraw an orbit once its body has drifted this far off the drawn line

/** An orbit line and the moment (Julian centuries after J2000) its ellipse was drawn for. */
interface DrawnOrbit {
  body: Body;
  line: PreciseLine;
  drawnAt: number;
}

/** Orbital elements change slowly, so a body gradually leaves the ellipse drawn earlier; redraw it once that shows. */
function keepOrbitsUnderBodies(orbits: DrawnOrbit[], centuries: number): void {
  for (const orbit of orbits) {
    const { body } = orbit;
    const drift = driftFromDrawnOrbit(body.elements!, body.rates!, orbit.drawnAt, centuries);
    if (drift > MAX_ORBIT_DRIFT_IN_RADII * body.radiusKm * KM) {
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
// Tidally locked: each moon turns once per orbit, keeping one face to its planet.
function circleParents(moons: (SceneMoon & BodyParts)[], hours: number): void {
  for (const { moon, anchor, mesh } of moons) {
    const angle = ((2 * Math.PI * hours) / 24 / moon.periodDays) % (2 * Math.PI);
    anchor.position.set(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(moon.orbitKm * KM);
    mesh.rotation.y = angle;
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

// --- Assembly ------------------------------------------------------------------

export function createSolarSystem(scene: THREE.Scene, texture: TextureLoader, onLabelClick: (name: string) => void): SolarSystem {
  const place = bodyBuilder(texture, onLabelClick);
  const now = centuriesSinceJ2000(Date.now());

  const sun = place(SUN, scene);

  const planets = PLANETS.map((planet) => place(planet, scene));
  const planetByName = new Map(planets.map((planet) => [planet.body.name, planet]));
  const earth = planetByName.get('Earth')!;
  earth.mesh.add(earthClouds(earth.radius, texture));
  planetByName.get('Saturn')!.tilt.add(saturnRing(texture));

  const moons = MOONS.map((moon) => {
    const parent = planetByName.get(moon.parent)!;
    const plane = orbitPlane(moon, parent);
    const orbit = circleLine(moon.orbitKm * KM, parent.body.color);
    plane.add(orbit);
    return { ...place(moon, plane), moon, orbit };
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
      const hours = centuries * 36525 * 24;
      followOrbits([...planets, ...asteroids], centuries);
      keepOrbitsUnderBodies(drawnOrbits, centuries);
      circleParents(moons, hours);
      spin([sun, ...planets, ...asteroids], simMs);
    },

    updateLabels(view, enabled) {
      for (const sceneBody of all) {
        sceneBody.label.visible = enabled && needsLabel(sceneBody, view);
      }
    },
  };
}
