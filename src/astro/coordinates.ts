import * as THREE from 'three';
import { DEG } from './constants';

// Scene axes (see kepler.ts): x = vernal equinox, y = ecliptic north, z = −(ecliptic y).
const OBLIQUITY = 23.4392911 * DEG; // J2000 mean obliquity of the ecliptic
const cosObl = Math.cos(OBLIQUITY),
  sinObl = Math.sin(OBLIQUITY);

/** Equatorial J2000 → scene. */
export const EQUATORIAL_TO_SCENE = new THREE.Matrix3().set(1, 0, 0, 0, -sinObl, cosObl, 0, -cosObl, -sinObl);

/** IAU equatorial J2000 → galactic (x towards the centre, y towards l = 90°, z to the north galactic pole). */
// oxfmt-ignore
const EQUATORIAL_TO_GALACTIC = new THREE.Matrix3().set(
  -0.0548755604, -0.8734370902, -0.4838350155,
  0.4941094279, -0.44482963, 0.7469822445,
  -0.867666149, -0.1980763734, 0.4559837762,
);

export const SCENE_TO_GALACTIC = EQUATORIAL_TO_GALACTIC.clone().multiply(EQUATORIAL_TO_SCENE.clone().transpose());
export const GALACTIC_TO_SCENE = SCENE_TO_GALACTIC.clone().transpose();

/** Unit vector in scene coords for a right ascension and declination (radians). */
export function equatorialToScene(ra: number, dec: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)).applyMatrix3(EQUATORIAL_TO_SCENE);
}

/** Up for the planets' orbital plane (the ecliptic). */
export const ECLIPTIC_NORTH = new THREE.Vector3(0, 1, 0);

/** Up for the Milky Way's plane: the north galactic pole, in scene coords. */
export const GALACTIC_NORTH = new THREE.Vector3(0, 0, 1).applyMatrix3(GALACTIC_TO_SCENE);
