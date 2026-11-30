import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SUN, PLANETS, MOONS, ASTEROIDS, SATURN_RING_KM, type Body, type Moon } from '../data/bodies';
import { KM, DEG, centuriesSinceJ2000 } from '../astro/constants';
import { keplerPosition } from '../astro/kepler';
import { bodyMaterial } from './materials';
import { makeLabel } from './labels';
import { orbitLine, circleLine } from './orbitLines';
import type { TextureLoader } from './textures';

export interface SceneBody {
  body: Body;
  anchor: THREE.Object3D; // sits at the body's centre, unscaled
  tilt: THREE.Object3D; // axial tilt
  mesh: THREE.Mesh;
  label: CSS2DObject;
}

export interface SceneMoon extends SceneBody {
  moon: Moon;
  line: THREE.LineLoop;
}

export interface SolarSystem {
  sun: SceneBody;
  planets: SceneBody[];
  moons: SceneMoon[];
  asteroids: SceneBody[];
  /** Everything but the Sun. */
  lit: SceneBody[];
  all: SceneBody[];
  byName: Map<string, SceneBody>;
  /** Holds the large asteroids and their orbits; add other asteroid layers here so "Show asteroids" covers them. */
  asteroidGroup: THREE.Group;
  orbitLines: THREE.Line[];
  /** Positions and spins at the simulated time. */
  update(simMs: number): void;
  /** Labels show while a body is too small to see; moon labels only once their orbit is visibly wide. */
  updateLabels(camera: THREE.Camera, pxPerRad: number, show: boolean): void;
}

type MakeBody = (body: Body, parent: THREE.Object3D, lumpiness?: number) => SceneBody;

const LABEL_MAX_DISK_PX = 6; // hide a label once the body itself is this big on screen
const MOON_LABEL_MIN_ORBIT_PX = 25; // show moon labels only once their orbit is this wide

export const radiusOf = (sceneBody: SceneBody): number => sceneBody.body.radiusKm * KM;
const isMoon = (sceneBody: SceneBody): sceneBody is SceneMoon => 'moon' in sceneBody;

// --- Geometry ----------------------------------------------------------------

function randomWaves(count: number): { dir: THREE.Vector3; freq: number; phase: number }[] {
  return Array.from({ length: count }, () => ({
    dir: new THREE.Vector3().randomDirection(),
    freq: 1 + Math.random() * 3,
    phase: Math.random() * Math.PI * 2,
  }));
}

// Sphere with low-frequency bumps for irregular asteroids.
// shortcut: normals are recomputed per vertex, so a faint seam shows along the UV seam; use mergeVertices + triplanar texturing if it bothers.
function lumpyGeometry(radius: number, lumpiness: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(radius, 64, 32);
  if (!lumpiness) {
    return geometry;
  }

  const waves = randomWaves(6);
  const pos = geometry.attributes.position;
  const dir = new THREE.Vector3();
  for (let vertex = 0; vertex < pos.count; vertex++) {
    dir.fromBufferAttribute(pos, vertex).normalize();
    const bump = waves.reduce((sum, wave) => sum + Math.sin(dir.dot(wave.dir) * wave.freq * Math.PI + wave.phase), 0);
    dir.multiplyScalar(radius * (1 + (lumpiness / 3) * bump));
    pos.setXYZ(vertex, dir.x, dir.y, dir.z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

// Saturn's rings: RingGeometry with UVs remapped so the strip texture runs radially.
function saturnRing(texture: TextureLoader): THREE.Mesh {
  const { inner, outer } = SATURN_RING_KM;
  const geo = new THREE.RingGeometry(inner * KM, outer * KM, 256, 1);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let vertex = 0; vertex < pos.count; vertex++) {
    const radiusKm = Math.hypot(pos.getX(vertex), pos.getY(vertex)) / KM;
    uv.setXY(vertex, (radiusKm - inner) / (outer - inner), 0.5);
  }

  const ringTex = texture('2k_saturn_ring_alpha.png');
  const material = new THREE.MeshStandardMaterial({
    map: ringTex,
    alphaMap: ringTex,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  const ring = new THREE.Mesh(geo, material);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

// Earth's clouds: a slightly larger transparent shell that rotates with the surface.
function earthClouds(earth: SceneBody, texture: TextureLoader): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(radiusOf(earth) * 1.008, 64, 32),
    new THREE.MeshStandardMaterial({ alphaMap: texture('2k_earth_clouds.jpg', false), transparent: true, depthWrite: false, roughness: 1 }),
  );
}

// --- Bodies --------------------------------------------------------------------

function bodyFactory(texture: TextureLoader, onLabelClick: (name: string) => void): MakeBody {
  return (body, parent, lumpiness = 0) => {
    const mesh = new THREE.Mesh(lumpyGeometry(body.radiusKm * KM, lumpiness), bodyMaterial(body, texture));
    const tilt = new THREE.Object3D();
    tilt.rotation.z = body.tiltDeg * DEG;
    tilt.add(mesh);

    const label = makeLabel(body.name, `background:${body.color}`, () => onLabelClick(body.name));
    const anchor = new THREE.Object3D();
    anchor.add(tilt, label);
    parent.add(anchor);

    return { body, anchor, tilt, mesh, label };
  };
}

// Moons orbit in their parent's equatorial plane (Earth's Moon: the ecliptic).
function createMoons(planetByName: Map<string, SceneBody>, makeBody: MakeBody): SceneMoon[] {
  return MOONS.map((moon) => {
    const parent = planetByName.get(moon.parent)!;
    const plane = new THREE.Object3D();
    if (moon.parent !== 'Earth') {
      plane.rotation.z = parent.body.tiltDeg * DEG;
    }
    plane.rotateX(moon.inclDeg * DEG);
    parent.anchor.add(plane);

    const line = circleLine(moon.orbitKm * KM, parent.body.color);
    plane.add(line);
    return { ...makeBody(moon, plane), moon, line };
  });
}

// --- Motion --------------------------------------------------------------------

function placeOnOrbits(bodies: SceneBody[], centuries: number): void {
  for (const { body, anchor } of bodies) {
    keplerPosition(body.elements!, body.rates!, centuries, anchor.position);
  }
}

function spin(bodies: SceneBody[], hours: number): void {
  for (const { body, mesh } of bodies) {
    mesh.rotation.y = ((2 * Math.PI * hours) / body.rotationHours) % (2 * Math.PI);
  }
}

// shortcut: moons use circular orbits with phase 0 at J2000 (not real ephemerides); swap in JPL ephemerides for exact positions.
function placeMoons(moons: SceneMoon[], hours: number): void {
  for (const { moon, anchor } of moons) {
    const angle = ((2 * Math.PI * hours) / 24 / moon.periodDays) % (2 * Math.PI);
    anchor.position.set(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(moon.orbitKm * KM);
  }
}

// --- Assembly ------------------------------------------------------------------

export function createSolarSystem(scene: THREE.Scene, texture: TextureLoader, onLabelClick: (name: string) => void): SolarSystem {
  const makeBody = bodyFactory(texture, onLabelClick);
  const now = centuriesSinceJ2000(Date.now());

  const sun = makeBody(SUN, scene);

  const planets = PLANETS.map((planet) => makeBody(planet, scene));
  const planetByName = new Map(planets.map((planet) => [planet.body.name, planet]));
  const earth = planetByName.get('Earth')!;
  earth.mesh.add(earthClouds(earth, texture));
  planetByName.get('Saturn')!.tilt.add(saturnRing(texture));
  const planetOrbits = PLANETS.map((planet) => orbitLine(planet.elements!, planet.rates!, now, planet.color));
  scene.add(...planetOrbits);

  const moons = createMoons(planetByName, makeBody);

  const asteroidGroup = new THREE.Group();
  scene.add(asteroidGroup);
  const asteroidOrbits = ASTEROIDS.map((asteroid) => orbitLine(asteroid.elements!, asteroid.rates!, now, asteroid.color, 0.18));
  asteroidGroup.add(...asteroidOrbits);
  const asteroids = ASTEROIDS.map((asteroid) => makeBody(asteroid, asteroidGroup, asteroid.lumpiness));

  const lit = [...planets, ...moons, ...asteroids];
  const all = [sun, ...lit];
  const isAsteroid = new Set<SceneBody>(asteroids);
  const tmp = new THREE.Vector3();

  function labelVisible(sceneBody: SceneBody, camera: THREE.Camera, pxPerRad: number): boolean {
    const dist = camera.position.distanceTo(sceneBody.anchor.getWorldPosition(tmp));
    if ((radiusOf(sceneBody) / dist) * pxPerRad >= LABEL_MAX_DISK_PX) {
      return false;
    }
    if (isMoon(sceneBody) && ((sceneBody.moon.orbitKm * KM) / dist) * pxPerRad <= MOON_LABEL_MIN_ORBIT_PX) {
      return false;
    }
    if (isAsteroid.has(sceneBody) && !asteroidGroup.visible) {
      return false;
    }
    return true;
  }

  return {
    sun,
    planets,
    moons,
    asteroids,
    lit,
    all,
    asteroidGroup,
    byName: new Map(all.map((sceneBody) => [sceneBody.body.name, sceneBody])),
    orbitLines: [...planetOrbits, ...moons.map((moon) => moon.line), ...asteroidOrbits],

    update(simMs) {
      const centuries = centuriesSinceJ2000(simMs);
      const hours = centuries * 36525 * 24;
      placeOnOrbits([...planets, ...asteroids], centuries);
      placeMoons(moons, hours);
      spin(all, hours);
    },

    updateLabels(camera, pxPerRad, show) {
      for (const sceneBody of all) {
        sceneBody.label.visible = show && labelVisible(sceneBody, camera, pxPerRad);
      }
    },
  };
}
