import * as THREE from 'three';
import { AU } from './astro/constants';
import { NAKED_EYE_LIMIT, litFraction } from './astro/photometry';
import { DEFAULT_ALBEDO } from './data/bodies';
import { radiusOf, type SceneBody } from './scene/solarSystem';

/** Eye adaptation: how bright the view is, and so how faint a star or planet the eye can still see. */
export interface Eye {
  /** 1 = dark-adapted, → 0 when the Sun or a large sunlit surface is in view. */
  adapt: number;
  /** Faintest visible magnitude right now. */
  limit: number;
  update(dt: number, camera: THREE.Camera, bodies: SceneBody[], pxPerRad: number): void;
}

const ORIGIN = new THREE.Vector3();
const ndc = new THREE.Vector3();
const pos = new THREE.Vector3();

function inView(camera: THREE.Camera, point: THREE.Vector3, margin: number): boolean {
  ndc.copy(point).project(camera);
  return ndc.z < 1 && Math.abs(ndc.x) < margin && Math.abs(ndc.y) < margin;
}

// Luminances are relative to a sunlit Earth filling the view.

function sunLuminance(camera: THREE.Camera): number {
  if (!inView(camera, ORIGIN, 1.3)) {
    return 0;
  }
  return 1000 / (camera.position.length() / AU) ** 2; // the Sun's flux falls off with distance
}

function bodiesLuminance(camera: THREE.Camera, bodies: SceneBody[], pxPerRad: number): number {
  const screenPx = window.innerWidth * window.innerHeight;
  let lum = 0;
  for (const sceneBody of bodies) {
    sceneBody.anchor.getWorldPosition(pos);
    if (!sceneBody.anchor.parent?.visible || !inView(camera, pos, 1)) {
      continue;
    }

    const diskPx = (radiusOf(sceneBody) / camera.position.distanceTo(pos)) * pxPerRad;
    const coverage = Math.min(1, (Math.PI * diskPx ** 2) / screenPx);
    const albedo = sceneBody.body.albedo ?? DEFAULT_ALBEDO;
    lum += (coverage * albedo * litFraction(pos, camera.position)) / (pos.length() / AU) ** 2;
  }
  return lum;
}

export function createEye(): Eye {
  return {
    adapt: 1,
    limit: NAKED_EYE_LIMIT,

    update(dt, camera, bodies, pxPerRad) {
      const lum = sunLuminance(camera) + bodiesLuminance(camera, bodies, pxPerRad);
      const target = 1 / (1 + 60 * Math.sqrt(lum));

      const rate = target < this.adapt ? 4 : 1; // pupils close fast, open slowly
      this.adapt += (target - this.adapt) * Math.min(1, dt * rate);
      this.limit = NAKED_EYE_LIMIT + 2.5 * Math.log10(this.adapt);
    },
  };
}
