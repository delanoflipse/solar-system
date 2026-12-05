import * as THREE from 'three';
import { DEG, daysSinceJ2000 } from './constants';
import { equatorialToScene } from './coordinates';

/**
 * IAU rotational elements (Archinal et al. 2018, WGCCRE 2015): the north pole's direction in ICRF, and the prime
 * meridian's angle W = meridianDeg + degPerDay·d, measured eastwards along the equator from the equator's ascending
 * node on the ICRF equator, d days after J2000.
 */
// shortcut: poles are held at their J2000 directions (precession ignored); add the per-century terms for dates far from 2000.
export interface Rotation {
  poleRaDeg: number;
  poleDecDeg: number;
  meridianDeg: number;
  degPerDay: number; // negative = retrograde
}

/** The north ecliptic pole, as right ascension and declination: the pole of bodies whose real one isn't known. */
export const ECLIPTIC_POLE = { raDeg: 270, decDeg: 66.5607 };

/**
 * Orientation of a plane with this pole: local y → the pole, local x → the plane's ascending node on the ICRF equator.
 * Both IAU prime meridians and JPL's satellite reference planes are measured from that node.
 */
export function poleFrame(raDeg: number, decDeg: number, out: THREE.Quaternion): THREE.Quaternion {
  const pole = equatorialToScene(raDeg * DEG, decDeg * DEG, new THREE.Vector3());
  const node = equatorialToScene((raDeg + 90) * DEG, 0, new THREE.Vector3());
  const completing = new THREE.Vector3().crossVectors(node, pole);
  return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(node, pole, completing));
}

/** How far the prime meridian has turned from the node (radians, 0–2π) at a simulated moment. */
export function meridianAngle(rotation: Rotation, simMs: number): number {
  const degrees = rotation.meridianDeg + rotation.degPerDay * daysSinceJ2000(simMs);
  return (((degrees % 360) + 360) % 360) * DEG;
}

/** Orientation of a body's surface: pole frame, then turned by the meridian angle about the pole (local y). */
export function surfaceOrientation(rotation: Rotation, simMs: number, out: THREE.Quaternion): THREE.Quaternion {
  const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), meridianAngle(rotation, simMs));
  return poleFrame(rotation.poleRaDeg, rotation.poleDecDeg, out).multiply(spin);
}
