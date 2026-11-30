import * as THREE from 'three';
import { expect, test } from 'vitest';
import { AU } from './constants';
import { absoluteMagnitude, apparentMagnitude, litFraction } from './photometry';

test('a body is fully lit with the Sun behind the observer and dark with the Sun behind it', () => {
  const body = new THREE.Vector3(AU, 0, 0);
  expect(litFraction(body, new THREE.Vector3(0.5 * AU, 0, 0))).toBeCloseTo(1);
  expect(litFraction(body, new THREE.Vector3(2 * AU, 0, 0))).toBeCloseTo(0);
});

test('Jupiter at opposition shines at about magnitude −2.7', () => {
  const absMag = absoluteMagnitude(69911, 0.538);
  expect(apparentMagnitude(absMag, 5.2 * AU, 4.2 * AU, 1)).toBeCloseTo(-2.7, 0);
});
