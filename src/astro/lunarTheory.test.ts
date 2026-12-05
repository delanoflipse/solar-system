import * as THREE from 'three';
import { expect, test } from 'vitest';
import { DAY_MS, DEG } from './constants';
import { lunarFacing, moonFromEarth } from './lunarTheory';

/** Where Earth stands in the Moon's sky, as lunar longitude and latitude (deg): the libration. */
function subEarthPoint(simMs: number): { longitude: number; latitude: number } {
  const towardsEarth = moonFromEarth(simMs, new THREE.Vector3()).negate().normalize();
  const local = towardsEarth.applyQuaternion(lunarFacing(simMs, new THREE.Quaternion()).invert());
  return { longitude: Math.atan2(-local.z, local.x) / DEG, latitude: Math.asin(local.y) / DEG };
}

test('over a year Earth wanders up to ~7.9° east–west and ~6.7° north–south in the Moon’s sky', () => {
  const samples = Array.from({ length: 365 * 4 }, (_unused, step) => subEarthPoint(Date.UTC(2026, 0, 1) + (step * DAY_MS) / 4));
  const widest = Math.max(...samples.map(({ longitude }) => Math.abs(longitude)));
  const highest = Math.max(...samples.map(({ latitude }) => Math.abs(latitude)));
  expect(widest).toBeGreaterThan(7);
  expect(widest).toBeLessThan(8.5);
  expect(highest).toBeGreaterThan(6.3);
  expect(highest).toBeLessThan(7);
});
