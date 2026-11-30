import * as THREE from 'three';
import { KM } from './constants';
import { GALACTIC_TO_SCENE } from './coordinates';

// The Sun's circular orbit around the Milky Way's centre: R0 ≈ 8.2 kpc, V ≈ 233 km/s (Reid et al. 2019, GRAVITY 2019).
// shortcut: ignores the Sun's ~18 km/s peculiar motion (incl. its bob through the disc); add (U,V,W) if that matters.
const GAL_R = 8.2 * 3.0857e16 * KM;
const GAL_OMEGA = (233 * KM) / GAL_R; // rad/s

/** Direction from the Sun to the galactic centre (l = 0°, b = 0°), in scene coords. */
export const GALACTIC_CENTRE = new THREE.Vector3(1, 0, 0).applyMatrix3(GALACTIC_TO_SCENE);
const FORWARD = new THREE.Vector3(0, 1, 0).applyMatrix3(GALACTIC_TO_SCENE); // l = 90°: direction of rotation

/** Where the Sun is dtMs from now, relative to where it is now (moving along a circle around the centre). */
export function galacticOffset(dtMs: number, out: THREE.Vector3): THREE.Vector3 {
  const angle = (GAL_OMEGA * dtMs) / 1000;
  const along = GAL_R * Math.sin(angle),
    inwards = 2 * GAL_R * Math.sin(angle / 2) ** 2; // = R(1 − cos), without cancellation
  return out.copy(FORWARD).multiplyScalar(along).addScaledVector(GALACTIC_CENTRE, inwards);
}
