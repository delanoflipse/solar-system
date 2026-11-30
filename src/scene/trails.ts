import * as THREE from 'three';
import { YEAR_MS, centuriesSinceJ2000 } from '../astro/constants';
import { keplerPosition } from '../astro/kepler';
import { galacticOffset } from '../astro/galaxy';
import type { SceneBody } from './solarSystem';

/**
 * Galactic motion: where each body has been while the Sun orbits the Milky Way's centre.
 * Drawn relative to the Sun's current position, so the paths stream out behind the moving system.
 * Recomputed from the orbital elements each frame, so nothing accumulates: at most TRAIL_POINTS per body.
 */
export interface Trails {
  update(simMs: number, years: number): void;
}

const TRAIL_POINTS = 2048; // fast inner planets hit this cap first and get a shorter trail

export function createTrails(scene: THREE.Scene, bodies: SceneBody[]): Trails {
  const trails = bodies.map(({ body }) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    const line = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: body.color, transparent: true, opacity: 0.6, depthWrite: false }),
    );
    line.frustumCulled = false;
    scene.add(line);
    const minStepMs = body.elements ? (body.elements.semiMajorAxis ** 1.5 * YEAR_MS) / 64 : Infinity; // ≥64 samples per orbit
    return { body, line, minStepMs };
  });
  const pos = new THREE.Vector3(),
    offset = new THREE.Vector3();

  return {
    update(simMs, years) {
      const lenMs = years * YEAR_MS;
      for (const { body, line, minStepMs } of trails) {
        line.visible = lenMs > 0;
        if (!line.visible) continue;
        const step = Math.min(minStepMs, lenMs / (TRAIL_POINTS - 1));
        const samples = Math.min(TRAIL_POINTS - 1, Math.ceil(lenMs / step));
        const gridMs = Math.floor(simMs / step) * step; // samples on a fixed grid so the line doesn't shimmer
        const attr = line.geometry.attributes.position as THREE.BufferAttribute;
        for (let sample = 0; sample <= samples; sample++) {
          const timeMs = sample === 0 ? simMs : gridMs - (sample - 1) * step;
          if (body.elements) keplerPosition(body.elements, body.rates!, centuriesSinceJ2000(timeMs), pos);
          else pos.set(0, 0, 0); // the Sun
          pos.add(galacticOffset(timeMs - simMs, offset));
          attr.setXYZ(sample, pos.x, pos.y, pos.z);
        }
        attr.needsUpdate = true;
        line.geometry.setDrawRange(0, samples + 1);
      }
    },
  };
}
