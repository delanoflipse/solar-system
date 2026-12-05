import * as THREE from 'three';
import { AU, DEG, KM, daysSinceJ2000 } from './constants';
import { ellipsePoint, positionFromElements, type Elements } from './kepler';
import { poleFrame } from './rotation';

/** A slow swing of the mean anomaly, e.g. Mimas and Tethys rocking in their 2:1 resonance. */
export interface Libration {
  amplitudeDeg: number;
  periodYears: number;
  phaseDeg: number;
}

/**
 * A moon's mean orbit: a precessing ellipse around its planet, in a reference plane whose pole is given in ICRF
 * (the moon's Laplace plane, or its planet's equator). The node is measured from that plane's ascending node on the
 * ICRF equator. Angles in degrees, at J2000. Fitted by scripts/fit-moons.mjs.
 */
export interface MoonOrbit {
  pole: [raDeg: number, decDeg: number];
  semiMajorAxisKm: number;
  eccentricity: number;
  inclination: number;
  node: number;
  argPeriapsis: number;
  meanAnomaly: number;
  meanAnomalyDegPerDay: number;
  apsisDegPerYear: number;
  nodeDegPerYear: number;
  libration?: Libration;
}

const DAYS_PER_YEAR = 365.25;

/** Sidereal period: once around in mean longitude. */
export function siderealPeriodDays(orbit: MoonOrbit): number {
  return 360 / (orbit.meanAnomalyDegPerDay + (orbit.apsisDegPerYear + orbit.nodeDegPerYear) / DAYS_PER_YEAR);
}

function librationDeg(libration: Libration | undefined, years: number): number {
  if (!libration) {
    return 0;
  }
  return libration.amplitudeDeg * Math.sin((2 * Math.PI * years) / libration.periodYears + libration.phaseDeg * DEG);
}

/** The orbit at a moment, as Standish elements (AU) in its reference plane. */
function elementsNow(orbit: MoonOrbit, simMs: number): Elements {
  const days = daysSinceJ2000(simMs);
  const years = days / DAYS_PER_YEAR;
  const node = orbit.node + orbit.nodeDegPerYear * years;
  const perihelion = node + orbit.argPeriapsis + orbit.apsisDegPerYear * years;
  const meanAnomaly = orbit.meanAnomaly + orbit.meanAnomalyDegPerDay * days + librationDeg(orbit.libration, years);
  return {
    semiMajorAxis: (orbit.semiMajorAxisKm * KM) / AU,
    eccentricity: orbit.eccentricity,
    inclination: orbit.inclination,
    meanLongitude: perihelion + meanAnomaly,
    perihelion,
    ascendingNode: node,
  };
}

const referenceFrame = (orbit: MoonOrbit): THREE.Quaternion => poleFrame(orbit.pole[0], orbit.pole[1], new THREE.Quaternion());

/** Where the moon is relative to its planet's centre (scene units and axes). */
export function moonOffset(orbit: MoonOrbit, simMs: number, out: THREE.Vector3): THREE.Vector3 {
  return positionFromElements(elementsNow(orbit, simMs), out).applyQuaternion(referenceFrame(orbit));
}

/** The surface frame for a spin pole (local y) with the prime meridian (local x) turned as close to `towardsParent` as it goes. */
export function meridianTowards(towardsParent: THREE.Vector3, pole: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  const meridian = towardsParent.clone().projectOnPlane(pole).normalize();
  const completing = meridian.clone().cross(pole);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(meridian, pole, completing));
}

/** Direction from the planet to where the moon would be on a circular orbit, and that orbit's normal. */
export function meanDirection(elements: Elements): { outwards: THREE.Vector3; orbitNormal: THREE.Vector3 } {
  const circular = { ...elements, eccentricity: 0 };
  const meanAnomaly = (elements.meanLongitude - elements.perihelion) * DEG;
  const outwards = ellipsePoint(circular, meanAnomaly, new THREE.Vector3()).normalize();
  const ahead = ellipsePoint(circular, meanAnomaly + Math.PI / 2, new THREE.Vector3());
  return { outwards, orbitNormal: outwards.clone().cross(ahead).normalize() };
}

/**
 * A tidally locked moon turns at a steady rate, so its prime meridian (local x) points at the planet from where the
 * moon would be on a circular orbit; on the real, eccentric orbit the planet rocks around that point (libration).
 * The pole (local y) is the orbit's normal.
 */
function facingParent(elements: Elements, out: THREE.Quaternion): THREE.Quaternion {
  const { outwards, orbitNormal } = meanDirection(elements);
  return meridianTowards(outwards.negate(), orbitNormal, out);
}

/** How the moon's surface is turned (scene axes). */
export function moonFacing(orbit: MoonOrbit, simMs: number, out: THREE.Quaternion): THREE.Quaternion {
  return facingParent(elementsNow(orbit, simMs), out).premultiply(referenceFrame(orbit));
}
