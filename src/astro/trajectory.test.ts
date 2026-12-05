import { expect, test } from 'vitest';
import * as THREE from 'three';
import { KM } from './constants';
import { interpolate, type TrajectorySample } from './trajectory';

// Voyager 1 from Horizons, ten days apart, four months after launch: the path is still curving round the Sun.
const VOYAGER_1_LATE_1977: TrajectorySample[] = [
  [-8042.5, 77336989.4, 265424339.6, 4998772.8, -15.891504, 23.000384, 0.314929],
  [-8032.5, 63444902.5, 284693226.6, 5259574.9, -16.245058, 21.624323, 0.28925],
];
// Horizons, halfway between them (1977-12-30 TDB).
const VOYAGER_1_HALFWAY_KM = [70429055.0, 275207372.3, 5131946.3];

test('Hermite interpolation between ten-day samples stays within 100 km of the true path', () => {
  const position = interpolate(VOYAGER_1_LATE_1977, -8037.5, new THREE.Vector3());
  const [eclipticX, eclipticY, eclipticZ] = VOYAGER_1_HALFWAY_KM;
  const truth = new THREE.Vector3(eclipticX, eclipticZ, -eclipticY).multiplyScalar(KM);

  expect(position.distanceTo(truth) / KM).toBeLessThan(100);
});
