import * as THREE from 'three';
import { expect, test } from 'vitest';
import { KM, centuriesSinceJ2000 } from './constants';
import { hiddenFractionOfSun } from './eclipse';
import { keplerPosition } from './kepler';
import { moonFromEarth } from './lunarTheory';
import { PLANETS } from '../data/bodies';

test('the hidden part of the Sun: none apart, all behind a bigger disk, a ring around a smaller one', () => {
  expect(hiddenFractionOfSun(1, 1, 2.5)).toBe(0);
  expect(hiddenFractionOfSun(1, 1.05, 0.01)).toBe(1);
  expect(hiddenFractionOfSun(1, 0.9, 0)).toBeCloseTo(0.81);
  expect(hiddenFractionOfSun(1, 1, 1)).toBeCloseTo((2 * Math.PI) / 3 / Math.PI - Math.sqrt(3) / 2 / Math.PI);
});

const earth = PLANETS.find((planet) => planet.name === 'Earth')!;
const EARTH_RADIUS_KM = 6371;

/** How far (km) a line from `from` through `through` passes from `point`. */
function missDistanceKm(from: THREE.Vector3, through: THREE.Vector3, point: THREE.Vector3): number {
  const direction = through.clone().sub(from).normalize();
  const offset = point.clone().sub(from);
  return offset.sub(direction.multiplyScalar(offset.dot(direction))).length() / KM;
}

function sunMoonEarth(utcMs: number): { sun: THREE.Vector3; moon: THREE.Vector3; earth: THREE.Vector3 } {
  const earthPosition = keplerPosition(earth.elements!, earth.rates!, centuriesSinceJ2000(utcMs));
  return { sun: new THREE.Vector3(), moon: moonFromEarth(utcMs, new THREE.Vector3()).add(earthPosition), earth: earthPosition };
}

test("the Moon's shadow crosses Earth on 8 April 2024, and misses it a day earlier", () => {
  const eclipse = sunMoonEarth(Date.UTC(2024, 3, 8, 18, 17));
  const dayBefore = sunMoonEarth(Date.UTC(2024, 3, 7, 18, 17));
  expect(missDistanceKm(eclipse.sun, eclipse.moon, eclipse.earth)).toBeLessThan(0.5 * EARTH_RADIUS_KM); // γ ≈ 0.34
  expect(missDistanceKm(dayBefore.sun, dayBefore.moon, dayBefore.earth)).toBeGreaterThan(5 * EARTH_RADIUS_KM);
});

test("the Moon passes through the middle of Earth's shadow on 14 March 2025", () => {
  const eclipse = sunMoonEarth(Date.UTC(2025, 2, 14, 6, 59));
  expect(missDistanceKm(eclipse.sun, eclipse.earth, eclipse.moon)).toBeLessThan(3000); // umbra radius ≈ 4600 km there
});
