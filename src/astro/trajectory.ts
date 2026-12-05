import * as THREE from 'three';
import { KM } from './constants';

/** [days since J2000 TDB, x, y, z (km), vx, vy, vz (km/s)] in ecliptic J2000 coordinates, as Horizons gives them. */
export type TrajectorySample = [number, number, number, number, number, number, number];

const SECONDS_PER_DAY = 86400;

export const firstDay = (samples: TrajectorySample[]): number => samples[0][0];
export const lastDay = (samples: TrajectorySample[]): number => samples[samples.length - 1][0];

/** Index of the last sample at or before `days` (samples sorted by time). */
function sampleBefore(samples: TrajectorySample[], days: number): number {
  let low = 0;
  let high = samples.length - 2;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (samples[middle][0] <= days) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/**
 * Position between samples, as a cubic Hermite curve through both positions with both velocities: the velocities
 * let sparse samples follow a curved path (about 300 km off at 10-day steps near Earth's orbit).
 * Returned in scene units and axes (x = vernal equinox, y = ecliptic north, z = −ecliptic y).
 */
export function interpolate(samples: TrajectorySample[], days: number, out: THREE.Vector3): THREE.Vector3 {
  const index = sampleBefore(samples, days);
  const before = samples[index];
  const after = samples[index + 1];
  const stepSeconds = (after[0] - before[0]) * SECONDS_PER_DAY;
  const fraction = (days - before[0]) / (after[0] - before[0]);

  const fractionSquared = fraction * fraction;
  const fractionCubed = fractionSquared * fraction;
  const startWeight = 2 * fractionCubed - 3 * fractionSquared + 1;
  const startVelocityWeight = (fractionCubed - 2 * fractionSquared + fraction) * stepSeconds;
  const endWeight = -2 * fractionCubed + 3 * fractionSquared;
  const endVelocityWeight = (fractionCubed - fractionSquared) * stepSeconds;

  const along = (axis: number): number =>
    startWeight * before[1 + axis] +
    startVelocityWeight * before[4 + axis] +
    endWeight * after[1 + axis] +
    endVelocityWeight * after[4 + axis];
  return out.set(along(0), along(2), -along(1)).multiplyScalar(KM);
}
