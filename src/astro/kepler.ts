import * as THREE from 'three';
import { AU, DEG } from './constants';

/** Keplerian elements (Standish form). */
export interface Elements {
  semiMajorAxis: number; // AU
  eccentricity: number;
  inclination: number; // deg
  meanLongitude: number; // deg
  perihelion: number; // longitude of perihelion, deg
  ascendingNode: number; // longitude of ascending node, deg
}

/** Elements `centuries` Julian centuries after J2000, given their J2000 values and per-century rates. */
export function elementsAt(j2000: Elements, rates: Elements, centuries: number): Elements {
  return {
    semiMajorAxis: j2000.semiMajorAxis + rates.semiMajorAxis * centuries,
    eccentricity: j2000.eccentricity + rates.eccentricity * centuries,
    inclination: j2000.inclination + rates.inclination * centuries,
    meanLongitude: j2000.meanLongitude + rates.meanLongitude * centuries,
    perihelion: j2000.perihelion + rates.perihelion * centuries,
    ascendingNode: j2000.ascendingNode + rates.ascendingNode * centuries,
  };
}

/** Point on the ellipse at an eccentric anomaly, as ecliptic coords mapped to three.js (y = ecliptic north). */
export function ellipsePoint(elements: Elements, eccentricAnomaly: number, out: THREE.Vector3): THREE.Vector3 {
  const { semiMajorAxis, eccentricity } = elements;
  // Position in the orbital plane, x towards perihelion.
  const planeX = semiMajorAxis * (Math.cos(eccentricAnomaly) - eccentricity);
  const planeY = semiMajorAxis * Math.sqrt(1 - eccentricity ** 2) * Math.sin(eccentricAnomaly);
  // Rotate by argument of perihelion, inclination and ascending node into the ecliptic frame.
  const argPeri = (elements.perihelion - elements.ascendingNode) * DEG;
  const node = elements.ascendingNode * DEG,
    incl = elements.inclination * DEG;
  const cosW = Math.cos(argPeri),
    sinW = Math.sin(argPeri);
  const cosN = Math.cos(node),
    sinN = Math.sin(node);
  const cosI = Math.cos(incl),
    sinI = Math.sin(incl);
  const eclX = (cosW * cosN - sinW * sinN * cosI) * planeX + (-sinW * cosN - cosW * sinN * cosI) * planeY;
  const eclY = (cosW * sinN + sinW * cosN * cosI) * planeX + (-sinW * sinN + cosW * cosN * cosI) * planeY;
  const eclZ = sinW * sinI * planeX + cosW * sinI * planeY;
  return out.set(eclX, eclZ, -eclY).multiplyScalar(AU);
}

/** Solve Kepler's equation E − e·sin E = M for the eccentric anomaly (Newton's method). */
function eccentricAnomalyFor(meanAnomaly: number, eccentricity: number): number {
  let eccentricAnomaly = meanAnomaly + eccentricity * Math.sin(meanAnomaly);
  for (let iteration = 0; iteration < 10; iteration++) {
    const step =
      (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) / (1 - eccentricity * Math.cos(eccentricAnomaly));
    eccentricAnomaly -= step;
    if (Math.abs(step) < 1e-12) {
      break;
    }
  }
  return eccentricAnomaly;
}

/** Mean anomaly (deg, −180…180): how far around the orbit from perihelion, at the average rate. */
export const meanAnomalyDeg = (elements: Elements): number => ((((elements.meanLongitude - elements.perihelion) % 360) + 540) % 360) - 180;

/** Where along the ellipse the body is, as the eccentric anomaly (radians) that ellipsePoint takes. */
export function eccentricAnomaly(elements: Elements): number {
  return eccentricAnomalyFor(meanAnomalyDeg(elements) * DEG, elements.eccentricity);
}

/** Heliocentric position of a body with these elements (its mean longitude says where along the orbit it is). */
export function positionFromElements(elements: Elements, out: THREE.Vector3): THREE.Vector3 {
  return ellipsePoint(elements, eccentricAnomaly(elements), out);
}

/** Heliocentric position `centuries` Julian centuries after J2000. */
export function keplerPosition(j2000: Elements, rates: Elements, centuries: number, out = new THREE.Vector3()): THREE.Vector3 {
  return positionFromElements(elementsAt(j2000, rates, centuries), out);
}

/**
 * How far (scene units) a body has drifted from its orbit as drawn at `drawnCenturies`: its true position now versus
 * the same point (same mean anomaly) on the drawn ellipse. Zero for orbits whose shape doesn't change.
 */
export function driftFromDrawnOrbit(j2000: Elements, rates: Elements, drawnCenturies: number, nowCenturies: number): number {
  const now = elementsAt(j2000, rates, nowCenturies);
  const drawn = elementsAt(j2000, rates, drawnCenturies);
  const sameSpotOnDrawn = { ...drawn, meanLongitude: drawn.perihelion + (now.meanLongitude - now.perihelion) };
  return positionFromElements(now, new THREE.Vector3()).distanceTo(positionFromElements(sameSpotOnDrawn, new THREE.Vector3()));
}
