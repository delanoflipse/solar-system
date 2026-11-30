import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DEG } from './constants';
import { equatorialToScene } from './coordinates';

test('the north ecliptic pole (RA 270°, Dec 66.56°) points up the scene y axis', () => {
  const pole = equatorialToScene(270 * DEG, 66.5607 * DEG, new THREE.Vector3());
  expect(pole.y).toBeCloseTo(1, 6);
});
