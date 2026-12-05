import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DEG, centuriesSinceJ2000 } from './constants';
import { keplerPosition } from './kepler';
import { surfaceOrientation } from './rotation';
import { PLANETS } from '../data/bodies';

const earth = PLANETS.find((planet) => planet.name === 'Earth')!;
const LOCAL_POLE = new THREE.Vector3(0, 1, 0);
const LOCAL_PRIME_MERIDIAN = new THREE.Vector3(1, 0, 0);

function towardsSunFromEarth(simMs: number): THREE.Vector3 {
  return keplerPosition(earth.elements!, earth.rates!, centuriesSinceJ2000(simMs)).negate().normalize();
}

function earthDirection(local: THREE.Vector3, simMs: number): THREE.Vector3 {
  return local.clone().applyQuaternion(surfaceOrientation(earth.rotation!, simMs, new THREE.Quaternion()));
}

test('at the June solstice the north pole leans 23.4° towards the Sun, at the December solstice away from it', () => {
  const june = Date.UTC(2026, 5, 21, 8, 24);
  const december = Date.UTC(2026, 11, 21, 20, 50);
  expect(earthDirection(LOCAL_POLE, june).angleTo(towardsSunFromEarth(june)) / DEG).toBeCloseTo(90 - 23.44, 0);
  expect(earthDirection(LOCAL_POLE, december).angleTo(towardsSunFromEarth(december)) / DEG).toBeCloseTo(90 + 23.44, 0);
});

test('Greenwich faces the Sun at noon UTC on an equinox (within the equation of time, ~2°)', () => {
  const noon = Date.UTC(2026, 2, 20, 12);
  expect(earthDirection(LOCAL_PRIME_MERIDIAN, noon).angleTo(towardsSunFromEarth(noon)) / DEG).toBeLessThan(3);
});
