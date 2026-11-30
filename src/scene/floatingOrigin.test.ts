import * as THREE from 'three';
import { expect, test } from 'vitest';
import { AU } from '../astro/constants';
import { createFloatingOrigin, preciseLine } from './floatingOrigin';

test('a vertex out at Pluto stays exact near the camera once the origin follows it', () => {
  const nearPluto = new THREE.Vector3(39.5 * AU + 0.123456, 0.654321, 0);
  const line = preciseLine(new Float64Array(nearPluto.toArray()), new THREE.LineBasicMaterial());

  const absoluteError = Math.abs(Math.fround(nearPluto.x) - nearPluto.x);
  expect(absoluteError).toBeGreaterThan(0.01); // what the GPU would see without a floating origin

  const origin = createFloatingOrigin();
  origin.track([line]);
  origin.follow(nearPluto.clone().addScalar(5), 5);

  const uploaded = new THREE.Vector3().fromBufferAttribute(line.line.geometry.attributes.position as THREE.BufferAttribute, 0);
  expect(uploaded.add(origin.position).distanceTo(nearPluto)).toBeLessThan(1e-5);
});
