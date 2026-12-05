import { expect, test } from 'vitest';
import { nextLunarEclipse, nextMarsCloseApproach, nextPlanetParade, nextSolarEclipse, planetSpanDeg } from './events';

const MINUTE_MS = 60 * 1000;
const NEW_YEAR_2024 = Date.UTC(2024, 0, 1);

test('the next solar eclipse after New Year 2024 is the total eclipse of 8 April, greatest at 18:17 UTC', () => {
  expect(Math.abs(nextSolarEclipse(NEW_YEAR_2024)! - Date.UTC(2024, 3, 8, 18, 17))).toBeLessThan(5 * MINUTE_MS);
});

test('the next lunar eclipse skips the faint penumbral one of March 2024 for the partial of 18 September', () => {
  expect(Math.abs(nextLunarEclipse(NEW_YEAR_2024)! - Date.UTC(2024, 8, 18, 2, 44))).toBeLessThan(10 * MINUTE_MS);
});

test('Mars comes closest on 20 February 2027', () => {
  expect(Math.abs(nextMarsCloseApproach(Date.UTC(2026, 11, 5)) - Date.UTC(2027, 1, 20))).toBeLessThan(24 * 60 * MINUTE_MS);
});

test('the five naked-eye planets gather within 10° on 8 September 2040', () => {
  const parade = nextPlanetParade(Date.UTC(2026, 11, 5), 30)!;
  expect(Math.abs(parade - Date.UTC(2040, 8, 8))).toBeLessThan(24 * 60 * MINUTE_MS);
  expect(planetSpanDeg(parade)).toBeLessThan(10);
});
