import * as THREE from 'three';
import { expect, test } from 'vitest';
import { KM } from '../astro/constants';
import { keplerPosition } from '../astro/kepler';
import { PLANETS } from '../data/bodies';
import { orbitLine } from './orbitLines';

/** Closest distance from a point to a closed polyline. */
function distanceToLoop(positions: Float64Array, point: THREE.Vector3): number {
  const count = positions.length / 3;
  const vertex = (index: number): THREE.Vector3 => new THREE.Vector3().fromArray(positions, (index % count) * 3);
  let closest = Infinity;
  for (let index = 0; index < count; index++) {
    const segment = new THREE.Line3(vertex(index), vertex(index + 1));
    closest = Math.min(closest, segment.closestPointToPoint(point, true, new THREE.Vector3()).distanceTo(point));
  }
  return closest;
}

test('Mercury stays on its line (within 0.2% of its radius) while it crosses the densely drawn stretch', () => {
  const mercury = PLANETS.find((planet) => planet.name === 'Mercury')!;
  const drawnAt = 0.27;
  const line = orbitLine(mercury, drawnAt);
  const quarterDayInCenturies = 0.25 / 36525;
  for (let step = -2; step <= 2; step++) {
    const position = keplerPosition(mercury.elements!, mercury.rates!, drawnAt + step * quarterDayInCenturies);
    expect(distanceToLoop(line.worldPositions, position) / (mercury.radiusKm * KM)).toBeLessThan(0.002);
  }
});
