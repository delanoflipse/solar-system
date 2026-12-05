import * as THREE from 'three';
import { DAY_MS, KM, YEAR_MS, centuriesSinceJ2000 } from './constants';
import { keplerPosition } from './kepler';
import { moonFromEarth } from './lunarTheory';
import { MOONS, PLANETS, SUN, type Body } from '../data/bodies';

const planet = (name: string): Body => PLANETS.find((body) => body.name === name)!;
const EARTH = planet('Earth');
const MARS = planet('Mars');
const NAKED_EYE_PLANETS = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'].map(planet);

const SUN_RADIUS = SUN.radiusKm * KM;
const EARTH_RADIUS = EARTH.radiusKm * KM;
const MOON_RADIUS = MOONS.find((moon) => moon.name === 'Moon')!.radiusKm * KM;
// Earth's atmosphere darkens a slightly wider shadow than geometry alone gives (the usual 1/50 enlargement).
const UMBRA_ENLARGEMENT = 1.02;

const ECLIPSE_STEP_MS = 15 * 60 * 1000; // shorter than the briefest partial eclipse
const ECLIPSE_SEARCH_MS = 3 * YEAR_MS; // there are at least two solar and usually two lunar eclipses a year
const PARADE_STEP_MS = DAY_MS;
const LAST_VALID_MS = Date.UTC(2050, 0, 1); // the planets' elements are fitted for 1800–2050
const REFINE_ITERATIONS = 60;

const scratchEarth = new THREE.Vector3();
const scratchMoon = new THREE.Vector3();

const planetAt = (body: Body, simMs: number, out: THREE.Vector3): THREE.Vector3 =>
  keplerPosition(body.elements!, body.rates!, centuriesSinceJ2000(simMs), out);

/** Distance of `point` from the line through the origin along unit `axis`, and how far along the axis it is. */
function offAxis(point: THREE.Vector3, axis: THREE.Vector3): { along: number; across: number } {
  const along = point.dot(axis);
  return { along, across: Math.sqrt(Math.max(0, point.lengthSq() - along * along)) };
}

/** How far Earth is outside the Moon's penumbra (scene units); negative while the Sun is partly hidden somewhere on Earth. */
export function solarEclipseMiss(simMs: number): number {
  const earth = planetAt(EARTH, simMs, scratchEarth);
  const moon = moonFromEarth(simMs, scratchMoon).add(earth);
  const { along, across } = offAxis(earth.clone().sub(moon), moon.clone().normalize());
  if (along <= 0) {
    return Infinity;
  }
  const penumbraRadius = MOON_RADIUS + along * Math.tan(Math.asin((SUN_RADIUS + MOON_RADIUS) / moon.length()));
  return across - penumbraRadius - EARTH_RADIUS;
}

/** How far the Moon is outside Earth's umbra (scene units); negative during a partial or total lunar eclipse. */
export function lunarEclipseMiss(simMs: number): number {
  const earth = planetAt(EARTH, simMs, scratchEarth);
  const moon = moonFromEarth(simMs, scratchMoon);
  const { along, across } = offAxis(moon, earth.clone().normalize());
  if (along <= 0) {
    return Infinity;
  }
  const umbraRadius = UMBRA_ENLARGEMENT * (EARTH_RADIUS - along * Math.tan(Math.asin((SUN_RADIUS - EARTH_RADIUS) / earth.length())));
  return across - umbraRadius - MOON_RADIUS;
}

/** Smallest arc of ecliptic longitude, seen from Earth, that holds all five naked-eye planets. */
export function planetSpanDeg(simMs: number): number {
  const earth = planetAt(EARTH, simMs, scratchEarth);
  const longitudes = NAKED_EYE_PLANETS.map((body) => {
    const seen = planetAt(body, simMs, new THREE.Vector3()).sub(earth);
    return THREE.MathUtils.euclideanModulo(THREE.MathUtils.radToDeg(Math.atan2(-seen.z, seen.x)), 360);
  }).sort((first, second) => first - second);
  const gaps = longitudes.map(
    (longitude, index) => (index === 0 ? longitudes[0] + 360 : longitude) - longitudes[(index + longitudes.length - 1) % longitudes.length],
  );
  return 360 - Math.max(...gaps);
}

export const marsDistance = (simMs: number): number => planetAt(MARS, simMs, scratchEarth).distanceTo(planetAt(EARTH, simMs, scratchMoon));

/** The moment `measure` is smallest within a step either side of `nearMs` (ternary search: one minimum there). */
function deepestNear(measure: (simMs: number) => number, nearMs: number, stepMs: number): number {
  let low = nearMs - stepMs;
  let high = nearMs + stepMs;
  for (let iteration = 0; iteration < REFINE_ITERATIONS; iteration++) {
    const lowerThird = low + (high - low) / 3;
    const upperThird = high - (high - low) / 3;
    if (measure(lowerThird) < measure(upperThird)) {
      high = upperThird;
    } else {
      low = lowerThird;
    }
  }
  return (low + high) / 2;
}

/** The deepest moment of the first dip of `measure` below zero after `fromMs`, or undefined if none before `untilMs`. */
function firstDip(measure: (simMs: number) => number, fromMs: number, stepMs: number, untilMs: number): number | undefined {
  for (let simMs = fromMs; simMs < untilMs; simMs += stepMs) {
    if (measure(simMs) < 0) {
      let deepestMs = simMs;
      while (measure(deepestMs + stepMs) < measure(deepestMs)) {
        deepestMs += stepMs;
      }
      return deepestNear(measure, deepestMs, stepMs);
    }
  }
  return undefined;
}

/** Greatest eclipse of the next solar eclipse (partial, annular or total) seen anywhere on Earth. */
export const nextSolarEclipse = (fromMs: number): number | undefined =>
  firstDip(solarEclipseMiss, fromMs, ECLIPSE_STEP_MS, fromMs + ECLIPSE_SEARCH_MS);

/** Middle of the next partial or total lunar eclipse (faint penumbral ones are left out). */
export const nextLunarEclipse = (fromMs: number): number | undefined =>
  firstDip(lunarEclipseMiss, fromMs, ECLIPSE_STEP_MS, fromMs + ECLIPSE_SEARCH_MS);

/** Tightest moment of the next gathering of all five naked-eye planets within `maxSpanDeg` of sky (until 2050). */
export const nextPlanetParade = (fromMs: number, maxSpanDeg: number): number | undefined =>
  firstDip((simMs) => planetSpanDeg(simMs) - maxSpanDeg, fromMs, PARADE_STEP_MS, LAST_VALID_MS);

/** Next closest approach of Mars to Earth (they come within reach every ~26 months). */
export function nextMarsCloseApproach(fromMs: number): number {
  let simMs = fromMs;
  while (marsDistance(simMs + DAY_MS) >= marsDistance(simMs)) {
    simMs += DAY_MS;
  }
  while (marsDistance(simMs + DAY_MS) < marsDistance(simMs)) {
    simMs += DAY_MS;
  }
  return deepestNear(marsDistance, simMs, DAY_MS);
}
