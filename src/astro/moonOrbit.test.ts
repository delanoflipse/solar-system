import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DEG, KM } from './constants';
import { EQUATORIAL_TO_SCENE } from './coordinates';
import { moonFromEarth } from './lunarTheory';
import { moonOffset } from './moonOrbit';
import { MOONS } from '../data/bodies';

// JPL Horizons, planet-centred ICRF positions (km) at 2026-12-05 00:00 TDB, 69.2 s ahead of UTC.
const HORIZONS_MS = Date.UTC(2026, 11, 5) - 69184;
const HORIZONS_KM: Record<string, [number, number, number]> = {
  Io: [414248.1227, -65227.9035, -24538.6737],
  Titan: [697137.6514, 976588.1886, -127265.8457],
  Triton: [274323.3332, 94252.7677, -204292.3485],
  Moon: [-349664.481, -152655.6483, -100091.6007],
};

const horizons = (name: string): THREE.Vector3 =>
  new THREE.Vector3(...HORIZONS_KM[name]).applyMatrix3(EQUATORIAL_TO_SCENE).multiplyScalar(KM);
const fitted = (name: string): THREE.Vector3 =>
  moonOffset(MOONS.find((moon) => moon.name === name)!.orbit!, HORIZONS_MS, new THREE.Vector3());

test('Io and Triton sit where Horizons puts them, to a fraction of a degree', () => {
  expect(fitted('Io').angleTo(horizons('Io')) / DEG).toBeLessThan(0.2);
  expect(fitted('Triton').angleTo(horizons('Triton')) / DEG).toBeLessThan(0.1);
});

test('Titan is within its fit tolerance of Horizons (eccentric, so a mean orbit is a few degrees out at worst)', () => {
  expect(fitted('Titan').angleTo(horizons('Titan')) / DEG).toBeLessThan(3);
});

test('the lunar theory puts the Moon within a few arcminutes and a few hundred km of Horizons', () => {
  const moon = moonFromEarth(HORIZONS_MS, new THREE.Vector3());
  const truth = horizons('Moon');
  expect(moon.angleTo(truth) / DEG).toBeLessThan(0.05);
  expect(Math.abs(moon.length() - truth.length()) / KM).toBeLessThan(300);
});
