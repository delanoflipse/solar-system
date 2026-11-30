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

/** Heliocentric position `centuries` Julian centuries after J2000, solving Kepler's equation. */
export function keplerPosition(j2000: Elements, rates: Elements, centuries: number, out = new THREE.Vector3()): THREE.Vector3 {
  const elements = elementsAt(j2000, rates, centuries);
  const meanAnomaly = (((((elements.meanLongitude - elements.perihelion) % 360) + 540) % 360) - 180) * DEG;
  const eccentricity = elements.eccentricity;
  // Newton's method on E − e·sin E = M.
  let eccentricAnomaly = meanAnomaly + eccentricity * Math.sin(meanAnomaly);
  for (let iteration = 0; iteration < 10; iteration++) {
    const step =
      (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) / (1 - eccentricity * Math.cos(eccentricAnomaly));
    eccentricAnomaly -= step;
    if (Math.abs(step) < 1e-12) {
      break;
    }
  }
  return ellipsePoint(elements, eccentricAnomaly, out);
}
