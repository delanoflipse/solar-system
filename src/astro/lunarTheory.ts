import * as THREE from 'three';
import { DEG, KM, centuriesSinceJ2000 } from './constants';
import type { Elements } from './kepler';
import { meanDirection, meridianTowards } from './moonOrbit';

// The Moon from a truncated lunar theory: longitude and latitude from Montenbruck & Pfleger's "MiniMoon"
// (Astronomy on the Personal Computer, §3.2; a few arcminutes), distance from the largest terms of Meeus'
// Table 47.A (Astronomical Algorithms, ch. 47; a few hundred km). Mean elements alone are off by up to ~1.5°,
// which is enough to move eclipses to the wrong dates.

const ARCSEC = DEG / 3600;
const MEAN_DISTANCE_KM = 385000.56;
const MEAN_INCLINATION_DEG = 5.145;
const EQUATOR_TO_ECLIPTIC_DEG = 1.543; // the Moon's spin axis to the ecliptic pole
const PRECESSION_DEG_PER_CENTURY = 1.396971; // general precession in longitude: equinox of date → J2000

const revolutions = (turns: number): number => 2 * Math.PI * (turns - Math.floor(turns));

/** Fundamental arguments (radians) at `centuries` after J2000 (TT). */
function lunarArguments(centuries: number) {
  return {
    meanLongitude: revolutions(0.606433 + 1336.855225 * centuries),
    moonAnomaly: revolutions(0.374897 + 1325.55241 * centuries),
    sunAnomaly: revolutions(0.993133 + 99.997361 * centuries),
    elongation: revolutions(0.827361 + 1236.853086 * centuries),
    latitudeArgument: revolutions(0.259086 + 1342.227825 * centuries),
    node: (125.0445479 - 1934.1362891 * centuries) * DEG,
  };
}

type LunarArguments = ReturnType<typeof lunarArguments>;

function longitudePerturbationArcsec({ moonAnomaly: moon, sunAnomaly: sun, elongation, latitudeArgument }: LunarArguments): number {
  // oxfmt-ignore
  return 22640 * Math.sin(moon) - 4586 * Math.sin(moon - 2 * elongation) + 2370 * Math.sin(2 * elongation)
    + 769 * Math.sin(2 * moon) - 668 * Math.sin(sun) - 412 * Math.sin(2 * latitudeArgument)
    - 212 * Math.sin(2 * moon - 2 * elongation) - 206 * Math.sin(moon + sun - 2 * elongation)
    + 192 * Math.sin(moon + 2 * elongation) - 165 * Math.sin(sun - 2 * elongation) - 125 * Math.sin(elongation)
    - 110 * Math.sin(moon + sun) + 148 * Math.sin(moon - sun) - 55 * Math.sin(2 * latitudeArgument - 2 * elongation);
}

function latitude(args: LunarArguments, longitudeArcsec: number): number {
  const { moonAnomaly: moon, sunAnomaly: sun, elongation, latitudeArgument } = args;
  const argument = latitudeArgument + (longitudeArcsec + 412 * Math.sin(2 * latitudeArgument) + 541 * Math.sin(sun)) * ARCSEC;
  const shifted = latitudeArgument - 2 * elongation;
  // oxfmt-ignore
  const correction = -526 * Math.sin(shifted) + 44 * Math.sin(moon + shifted) - 31 * Math.sin(-moon + shifted)
    - 23 * Math.sin(sun + shifted) + 11 * Math.sin(-sun + shifted) - 25 * Math.sin(-2 * moon + latitudeArgument)
    + 21 * Math.sin(-moon + latitudeArgument);
  return (18520 * Math.sin(argument) + correction) * ARCSEC;
}

function distanceKm({ moonAnomaly: moon, sunAnomaly: sun, elongation, latitudeArgument }: LunarArguments): number {
  // oxfmt-ignore
  return MEAN_DISTANCE_KM - 20905.355 * Math.cos(moon) - 3699.111 * Math.cos(2 * elongation - moon)
    - 2955.968 * Math.cos(2 * elongation) - 569.925 * Math.cos(2 * moon) + 48.888 * Math.cos(sun)
    - 3.149 * Math.cos(2 * latitudeArgument) + 246.158 * Math.cos(2 * elongation - 2 * moon)
    - 152.138 * Math.cos(2 * elongation - sun - moon) - 170.733 * Math.cos(2 * elongation + moon)
    - 204.586 * Math.cos(2 * elongation - sun) - 129.62 * Math.cos(sun - moon) + 108.743 * Math.cos(elongation)
    + 104.755 * Math.cos(sun + moon);
}

/** Where the Moon is relative to Earth's centre (scene units and axes, J2000 ecliptic). */
export function moonFromEarth(simMs: number, out: THREE.Vector3): THREE.Vector3 {
  const centuries = centuriesSinceJ2000(simMs);
  const args = lunarArguments(centuries);
  const longitudeArcsec = longitudePerturbationArcsec(args);
  const longitude = args.meanLongitude + longitudeArcsec * ARCSEC - PRECESSION_DEG_PER_CENTURY * centuries * DEG;
  const lat = latitude(args, longitudeArcsec);
  return out
    .set(Math.cos(lat) * Math.cos(longitude), Math.sin(lat), -Math.cos(lat) * Math.sin(longitude))
    .multiplyScalar(distanceKm(args) * KM);
}

/** The Moon's mean orbit at a moment: circular, on the regressing node, in J2000 ecliptic elements. */
export function meanLunarOrbit(simMs: number): Elements {
  const centuries = centuriesSinceJ2000(simMs);
  const args = lunarArguments(centuries);
  const precession = PRECESSION_DEG_PER_CENTURY * centuries;
  const node = args.node / DEG - precession;
  return {
    semiMajorAxis: 1,
    eccentricity: 0,
    inclination: MEAN_INCLINATION_DEG,
    meanLongitude: args.meanLongitude / DEG - precession,
    perihelion: node,
    ascendingNode: node,
  };
}

/**
 * The Moon's spin axis, by Cassini's laws: 1.54° from the ecliptic pole, on the far side from the orbit's pole, so the
 * three poles share a plane that turns with the regressing node.
 */
function lunarPole(nodeDeg: number): THREE.Vector3 {
  const tilt = EQUATOR_TO_ECLIPTIC_DEG * DEG;
  const node = nodeDeg * DEG;
  return new THREE.Vector3(-Math.sin(tilt) * Math.sin(node), Math.cos(tilt), -Math.sin(tilt) * Math.cos(node));
}

/**
 * How the Moon's surface is turned (scene axes). It spins steadily and keeps its near side towards Earth on average;
 * Earth wobbles about that mean (libration): in longitude from the eccentric orbit, in latitude from the tilted axis.
 */
export function lunarFacing(simMs: number, out: THREE.Quaternion): THREE.Quaternion {
  const meanOrbit = meanLunarOrbit(simMs);
  const { outwards } = meanDirection(meanOrbit);
  return meridianTowards(outwards.negate(), lunarPole(meanOrbit.ascendingNode), out);
}
