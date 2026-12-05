import * as THREE from 'three';
import { AU } from './astro/constants';
import { NAKED_EYE_LIMIT, litFraction } from './astro/photometry';
import { DEFAULT_ALBEDO } from './data/bodies';
import type { SceneBody } from './scene/solarSystem';
import type { View } from './view';

/** The eye adapting to the light in view, and so how faint a star or planet it can still see. */
export interface Eye {
  /** 1 = fully dark-adapted; towards 0 when the Sun or a large sunlit surface is in view. */
  darkAdaptation: number;
  /** Faintest magnitude visible right now. */
  faintestMagnitude: number;
  /** `sunVisible`: fraction of the Sun's disk not hidden by a body in front of it. */
  adaptTo(view: View, bodies: SceneBody[], sunVisible: number, dt: number): void;
}

const SUN_MARGIN = 1.3; // the Sun dazzles even from just outside the view
const CLOSE_SPEED = 4; // pupils close fast...
const OPEN_SPEED = 1; // ...and open slowly

const pos = new THREE.Vector3();

// Brightness of what's in view, relative to a sunlit Earth filling the screen.

function sunBrightness(view: View): number {
  if (!view.isOnScreen(new THREE.Vector3(), SUN_MARGIN)) {
    return 0;
  }
  return 1000 / (view.camera.position.length() / AU) ** 2; // the Sun's flux falls off with distance
}

function bodyBrightness(sceneBody: SceneBody, view: View): number {
  sceneBody.position(pos);
  if (!sceneBody.isShown() || !view.isOnScreen(pos)) {
    return 0;
  }

  const diskPx = view.pixelsFor(sceneBody.radius, view.distanceTo(pos));
  const screenCoverage = Math.min(1, (Math.PI * diskPx ** 2) / view.screenAreaPx);
  const albedo = sceneBody.body.albedo ?? DEFAULT_ALBEDO;
  const sunlight = 1 / (pos.length() / AU) ** 2;
  return screenCoverage * albedo * litFraction(pos, view.camera.position) * sunlight;
}

function sceneBrightness(view: View, bodies: SceneBody[], sunVisible: number): number {
  return bodies.reduce((sum, sceneBody) => sum + bodyBrightness(sceneBody, view), sunBrightness(view) * sunVisible);
}

export function createEye(): Eye {
  return {
    darkAdaptation: 1,
    faintestMagnitude: NAKED_EYE_LIMIT,

    adaptTo(view, bodies, sunVisible, dt) {
      const target = 1 / (1 + 60 * Math.sqrt(sceneBrightness(view, bodies, sunVisible)));

      const speed = target < this.darkAdaptation ? CLOSE_SPEED : OPEN_SPEED;
      this.darkAdaptation += (target - this.darkAdaptation) * Math.min(1, dt * speed);
      this.faintestMagnitude = NAKED_EYE_LIMIT + 2.5 * Math.log10(this.darkAdaptation);
    },
  };
}
