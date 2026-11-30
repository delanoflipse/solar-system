import { expect, test } from 'vitest';
import { AU, DEG, KM } from './constants';
import { driftFromDrawnOrbit, keplerPosition } from './kepler';
import { ASTEROIDS, PLANETS } from '../data/bodies';

test('Earth at J2000 is 0.9833 AU from the Sun at heliocentric longitude 100.4°', () => {
  const earth = PLANETS.find((planet) => planet.name === 'Earth')!;
  const pos = keplerPosition(earth.elements!, earth.rates!, 0);
  expect(pos.length() / AU).toBeCloseTo(0.9833, 3);
  expect(Math.atan2(-pos.z, pos.x) / DEG).toBeCloseTo(100.4, 0);
});

test("Pluto drifts off an orbit drawn a year earlier, while an asteroid's fixed orbit never drifts", () => {
  const pluto = PLANETS.find((planet) => planet.name === 'Pluto')!;
  expect(driftFromDrawnOrbit(pluto.elements!, pluto.rates!, 0.26, 0.26)).toBe(0);
  expect(driftFromDrawnOrbit(pluto.elements!, pluto.rates!, 0.26, 0.27)).toBeGreaterThan(pluto.radiusKm * KM);

  const ceres = ASTEROIDS.find((asteroid) => asteroid.name === 'Ceres')!;
  expect(driftFromDrawnOrbit(ceres.elements!, ceres.rates!, 0.26, 0.36)).toBeLessThan(1e-6);
});
