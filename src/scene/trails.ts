import * as THREE from 'three';
import type { Body } from '../data/bodies';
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
  /** Show where everything was over the past `years` (0 hides the trails), precise near `origin`. */
  draw(simMs: number, years: number, origin: THREE.Vector3): void;
}

interface Trail {
  body: Body;
  line: THREE.Line;
  minStepMs: number;
}

const TRAIL_POINTS = 2048; // fast inner planets hit this cap first and get a shorter trail
const MIN_SAMPLES_PER_ORBIT = 64;

const pos = new THREE.Vector3();
const offset = new THREE.Vector3();

function createTrail(scene: THREE.Scene, body: Body): Trail {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: body.color, transparent: true, opacity: 0.6, depthWrite: false }));
  line.frustumCulled = false;
  scene.add(line);

  const periodMs = body.elements ? body.elements.semiMajorAxis ** 1.5 * YEAR_MS : Infinity;
  return { body, line, minStepMs: periodMs / MIN_SAMPLES_PER_ORBIT };
}

/** Where the body is at `timeMs`, seen from where the Sun is at `nowMs`. */
function galacticPosition(body: Body, timeMs: number, nowMs: number, out: THREE.Vector3): THREE.Vector3 {
  if (body.elements) {
    keplerPosition(body.elements, body.rates!, centuriesSinceJ2000(timeMs), out);
  } else {
    out.set(0, 0, 0); // the Sun
  }
  return out.add(galacticOffset(timeMs - nowMs, offset));
}

// Positions are written relative to `origin` (see floatingOrigin.ts): trails reach hundreds of AU.
function fillTrail({ body, line, minStepMs }: Trail, simMs: number, lengthMs: number, origin: THREE.Vector3): void {
  const step = Math.min(minStepMs, lengthMs / (TRAIL_POINTS - 1));
  const samples = Math.min(TRAIL_POINTS - 1, Math.ceil(lengthMs / step));
  const gridMs = Math.floor(simMs / step) * step; // samples on a fixed grid so the line doesn't shimmer

  const attr = line.geometry.attributes.position as THREE.BufferAttribute;
  for (let sample = 0; sample <= samples; sample++) {
    const timeMs = sample === 0 ? simMs : gridMs - (sample - 1) * step;
    galacticPosition(body, timeMs, simMs, pos).sub(origin);
    attr.setXYZ(sample, pos.x, pos.y, pos.z);
  }

  attr.needsUpdate = true;
  line.position.copy(origin);
  line.geometry.setDrawRange(0, samples + 1);
}

export function createTrails(scene: THREE.Scene, bodies: SceneBody[]): Trails {
  const trails = bodies.map(({ body }) => createTrail(scene, body));

  return {
    draw(simMs, years, origin) {
      const lengthMs = years * YEAR_MS;
      for (const trail of trails) {
        trail.line.visible = lengthMs > 0;
        if (trail.line.visible) {
          fillTrail(trail, simMs, lengthMs, origin);
        }
      }
    },
  };
}
