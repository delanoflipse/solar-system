import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DEG } from './astro/constants';
import { radiusOf, type SceneBody } from './scene/solarSystem';

/** Turns towards a body, zooms in at a constant log rate, then follows it; the mouse wheel zooms smoothly. */
export interface CameraRig {
  readonly focused: SceneBody;
  /** Fly to a body, ending `dist` away (default: 5 radii). */
  focus(target: SceneBody, dist?: number): void;
  /** Follow a body from where the camera is now, without flying. */
  follow(target: SceneBody): void;
  update(dt: number): void;
}

const FLY_SECONDS = 2.5;
const TURN = 0.3; // fraction of the flight spent turning before zooming
const MAX_DIST = 3e8; // ~2000 AU: room for 10-year galactic trails
const ease = (progress: number): number => progress * progress * (3 - 2 * progress); // smoothstep

export const pixelsPerRadian = (camera: THREE.PerspectiveCamera): number => window.innerHeight / 2 / Math.tan((camera.fov * DEG) / 2);

export function createCameraRig(camera: THREE.PerspectiveCamera, controls: OrbitControls, wheelTargets: HTMLElement[]): CameraRig {
  let focused: SceneBody;
  let zoomLog = 0; // pending wheel zoom, in log-distance units
  const fly = { progress: 1, fromCam: new THREE.Vector3(), fromDir: new THREE.Vector3(), toDist: 1 };
  const lastPos = new THREE.Vector3();
  const minDistance = (): number => radiusOf(focused) * 1.1;

  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (fly.progress < 1) {
      return;
    } // no zooming mid-flight
    zoomLog += Math.sign(event.deltaY) * Math.min(Math.abs(event.deltaY), 200) * 0.0025;
  };
  // Labels sit above the canvas and catch the wheel, so their layer listens too.
  for (const element of wheelTargets) {
    element.addEventListener('wheel', onWheel, { passive: false });
  }

  // Turn first: the camera stays put while the view direction swings to the body.
  function viewDirection(toDir: THREE.Vector3): THREE.Vector3 {
    const turn = ease(Math.min(1, fly.progress / TURN));
    const fullTurn = new THREE.Quaternion().setFromUnitVectors(fly.fromDir, toDir);
    return fly.fromDir.clone().applyQuaternion(new THREE.Quaternion().slerp(fullTurn, turn));
  }

  // Then zoom: approach along the original line of sight, distance interpolated in log space.
  function zoomDistance(pos: THREE.Vector3): number {
    const zoom = ease(Math.max(0, (fly.progress - TURN) / (1 - TURN)));
    return Math.exp(THREE.MathUtils.lerp(Math.log(fly.fromCam.distanceTo(pos)), Math.log(fly.toDist), zoom));
  }

  function flyStep(pos: THREE.Vector3, dt: number): void {
    fly.progress = Math.min(1, fly.progress + dt / FLY_SECONDS);

    const toDir = pos.clone().sub(fly.fromCam).normalize();
    const dist = zoomDistance(pos);
    camera.position.copy(pos).addScaledVector(toDir, -dist);
    controls.target.copy(camera.position).addScaledVector(viewDirection(toDir), dist);

    if (fly.progress === 1) {
      controls.minDistance = minDistance();
    }
  }

  // Smooth wheel zoom: consume a fraction of the pending zoom each frame.
  function wheelZoom(dt: number): void {
    const step = zoomLog * Math.min(1, dt * 10);
    zoomLog -= step;

    const offset = camera.position.clone().sub(controls.target);
    const dist = THREE.MathUtils.clamp(offset.length() * Math.exp(step), controls.minDistance, MAX_DIST);
    camera.position.copy(controls.target).addScaledVector(offset.normalize(), dist);
  }

  function followStep(pos: THREE.Vector3, dt: number): void {
    const moved = pos.clone().sub(lastPos);
    controls.target.add(moved);
    camera.position.add(moved);
    wheelZoom(dt);
  }

  return {
    get focused() {
      return focused;
    },
    focus(target, dist) {
      focused = target;
      fly.progress = 0;
      fly.fromCam.copy(camera.position);
      fly.fromDir.subVectors(controls.target, camera.position).normalize();
      fly.toDist = dist ?? radiusOf(target) * 5;
      controls.minDistance = 0;
      zoomLog = 0;
    },
    follow(target) {
      focused = target;
      fly.progress = 1;
      controls.minDistance = minDistance();
      target.anchor.getWorldPosition(lastPos);
    },
    update(dt) {
      const pos = focused.anchor.getWorldPosition(new THREE.Vector3());
      if (fly.progress < 1) {
        flyStep(pos, dt);
      } else {
        followStep(pos, dt);
      }
      lastPos.copy(pos);
    },
  };
}
