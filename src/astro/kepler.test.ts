import { expect, test } from 'vitest';
import { AU, DEG } from './constants';
import { keplerPosition } from './kepler';
import { PLANETS } from '../data/bodies';

test('Earth at J2000 is 0.9833 AU from the Sun at heliocentric longitude 100.4°', () => {
  const earth = PLANETS.find((planet) => planet.name === 'Earth')!;
  const pos = keplerPosition(earth.elements!, earth.rates!, 0);
  expect(pos.length() / AU).toBeCloseTo(0.9833, 3);
  expect(Math.atan2(-pos.z, pos.x) / DEG).toBeCloseTo(100.4, 0);
});
