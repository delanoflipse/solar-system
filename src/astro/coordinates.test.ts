import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DEG } from './constants';
import { ECLIPTIC_NORTH, GALACTIC_NORTH, equatorialToScene } from './coordinates';

test('the north ecliptic pole (RA 270°, Dec 66.56°) points up the scene y axis', () => {
  const pole = equatorialToScene(270 * DEG, 66.5607 * DEG, new THREE.Vector3());
  expect(pole.y).toBeCloseTo(1, 6);
});

test('the north galactic pole (RA 192.859°, Dec 27.128°) is galactic north, ~60° from ecliptic north', () => {
  const pole = equatorialToScene(192.85948 * DEG, 27.12825 * DEG, new THREE.Vector3());
  expect(pole.angleTo(GALACTIC_NORTH) / DEG).toBeLessThan(0.01);
  expect(GALACTIC_NORTH.angleTo(ECLIPTIC_NORTH) / DEG).toBeCloseTo(60.2, 0);
});
