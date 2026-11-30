import * as THREE from 'three';
import { AU } from './constants';

/** Faintest magnitude a dark-adapted naked eye sees. */
export const NAKED_EYE_LIMIT = 6.5;

/** Absolute magnitude (H) of a body from its radius and geometric albedo. */
export const absoluteMagnitude = (radiusKm: number, albedo: number): number => 5 * Math.log10(1329 / (2 * radiusKm * Math.sqrt(albedo)));

/** Fraction of a body's disk that is sunlit as seen from the camera (the Sun sits at the origin). */
export function litFraction(body: THREE.Vector3, camera: THREE.Vector3): number {
  const toSun = body.clone().negate().normalize();
  const toCam = camera.clone().sub(body).normalize();
  return (1 + toSun.dot(toCam)) / 2;
}

/** Apparent magnitude from absolute magnitude, distances (scene units) to the Sun and the observer, and lit fraction. shaders/belt.vert mirrors this. */
export const apparentMagnitude = (absMag: number, sunDist: number, camDist: number, lit: number): number =>
  absMag + 5 * Math.log10((sunDist / AU) * (camDist / AU)) - 2.5 * Math.log10(Math.max(lit, 1e-4));
