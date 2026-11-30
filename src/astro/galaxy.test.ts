import * as THREE from 'three';
import { expect, test } from 'vitest';
import { AU, DEG, YEAR_MS } from './constants';
import { equatorialToScene } from './coordinates';
import { GALACTIC_CENTRE, galacticOffset } from './galaxy';

test('Sgr A* (RA 266.417°, Dec −29.008°) lies at the galactic centre', () => {
  const sgrA = equatorialToScene(266.41684 * DEG, -29.00781 * DEG, new THREE.Vector3());
  expect(sgrA.angleTo(GALACTIC_CENTRE) / DEG).toBeLessThan(0.1);
});

test('the Sun moves ~49 AU a year through the galaxy', () => {
  expect(galacticOffset(YEAR_MS, new THREE.Vector3()).length() / AU).toBeCloseTo(49.1, 0);
});
