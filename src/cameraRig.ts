import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { SceneBody } from './scene/solarSystem';

/** Flies to a body along a curve (swinging around it while closing in) and then follows it; the wheel zooms smoothly. */
export interface CameraRig {
  readonly focused: SceneBody;
  /** Fly to a body, ending `distance` away (default: 5 radii) on its `side` (unit vector; default: the side faced now). */
  flyTo(target: SceneBody, distance?: number, side?: THREE.Vector3): void;
  /** Follow a body from where the camera is now, without flying. */
  follow(target: SceneBody): void;
  /** Tilt the view so `up` points up on screen, e.g. galactic north to see the Milky Way level. */
  levelTo(up: THREE.Vector3): void;
  /** Drop the level: dragging turns the view about whatever is up on screen, so it rolls over the poles. */
  rotateFreely(): void;
  update(dt: number): void;
}

/**
 * A curved flight to a body. Positions are relative to the body, so the curve follows it as it moves:
 * the camera's side of the body swings from where it started to the side it was looking from, while the
 * distance shrinks in log space. The arc does most of the turning, so the view ends up roughly where it was
 * pointing, with the body now in front.
 */
interface Flight {
  progress: number; // 0 → 1
  startSide: THREE.Vector3; // unit vector from the body to the camera at the start
  endSide: THREE.Vector3; // unit vector from the body to the camera at the end
  startDistance: number;
  endDistance: number;
  startLook: THREE.Vector3; // where the camera was looking at the start
}

const FLIGHT_SECONDS = 2.5;
const LOOK_SHARE = 0.5; // the view settles on the body within this part of the flight
const MAX_DISTANCE = 3e8; // ~2000 AU: room for 10-year galactic trails
const CLOSEST_APPROACH = 1.1; // in body radii
const WHEEL_ZOOM_PER_PIXEL = 0.0025; // log-distance per pixel of wheel movement
const WHEEL_SMOOTHING = 10; // per second
const LEVEL_SMOOTHING = 4; // per second: the view settles on a new "up" in about a second
const SCREEN_UP = new THREE.Vector3(0, 1, 0);

/** Eases in and out with zero speed and zero acceleration at both ends, so the flight never jolts. */
const smootherstep = (progress: number): number => progress ** 3 * (progress * (progress * 6 - 15) + 10);

/** Rotate unit vector `from` towards `to` by a fraction of the angle between them. */
function swing(from: THREE.Vector3, to: THREE.Vector3, fraction: number): THREE.Vector3 {
  const fullSwing = new THREE.Quaternion().setFromUnitVectors(from, to);
  return from.clone().applyQuaternion(new THREE.Quaternion().slerp(fullSwing, fraction));
}

function logLerp(from: number, to: number, fraction: number): number {
  return Math.exp(THREE.MathUtils.lerp(Math.log(from), Math.log(to), fraction));
}

export function createCameraRig(camera: THREE.PerspectiveCamera, controls: OrbitControls, inputElements: HTMLElement[]): CameraRig {
  let focused: SceneBody;
  let pendingZoom = 0; // log-distance still to zoom
  const targetUp = camera.up.clone();
  let freely = false;
  const flight: Flight = {
    progress: 1,
    startSide: new THREE.Vector3(),
    endSide: new THREE.Vector3(),
    startDistance: 1,
    endDistance: 1,
    startLook: new THREE.Vector3(),
  };
  const flying = (): boolean => flight.progress < 1;
  const lastBodyPos = new THREE.Vector3();

  const closestApproach = (): number => focused.radius * CLOSEST_APPROACH;

  function onWheel(event: WheelEvent): void {
    event.preventDefault();
    if (flying()) {
      return;
    }
    const pixels = Math.sign(event.deltaY) * Math.min(Math.abs(event.deltaY), 200);
    pendingZoom += pixels * WHEEL_ZOOM_PER_PIXEL;
  }
  // Labels sit above the canvas and catch the wheel, so every input layer listens.
  for (const element of inputElements) {
    element.addEventListener('wheel', onWheel, { passive: false });
  }

  function flyStep(bodyPos: THREE.Vector3, dt: number): void {
    flight.progress = Math.min(1, flight.progress + dt / FLIGHT_SECONDS);
    const along = smootherstep(flight.progress);

    const side = swing(flight.startSide, flight.endSide, along);
    const distance = logLerp(flight.startDistance, flight.endDistance, along);
    camera.position.copy(bodyPos).addScaledVector(side, distance);

    const towardsBody = side.clone().negate();
    const look = swing(flight.startLook, towardsBody, smootherstep(Math.min(1, flight.progress / LOOK_SHARE)));
    controls.target.copy(camera.position).addScaledVector(look, distance);

    if (!flying()) {
      controls.minDistance = closestApproach();
    }
  }

  // Each frame consumes a fraction of the pending zoom, so the wheel feels smooth.
  function applyWheelZoom(dt: number): void {
    const step = pendingZoom * Math.min(1, dt * WHEEL_SMOOTHING);
    pendingZoom -= step;

    const offset = camera.position.clone().sub(controls.target);
    const distance = THREE.MathUtils.clamp(offset.length() * Math.exp(step), controls.minDistance, MAX_DISTANCE);
    camera.position.copy(controls.target).addScaledVector(offset.normalize(), distance);
  }

  // OrbitControls caches the rotation from camera.up to its internal "up" when constructed; refresh it so orbiting
  // with the mouse keeps the new up.
  // shortcut: writes OrbitControls' private _quat/_quatInverse; switch if three.js exposes a public way to change up.
  function syncControlsWithUp(): void {
    const cached = controls as unknown as { _quat: THREE.Quaternion; _quatInverse: THREE.Quaternion };
    cached._quat.setFromUnitVectors(camera.up, SCREEN_UP);
    cached._quatInverse.copy(cached._quat).invert();
  }

  // OrbitControls stops at the poles of its up axis. Taking up afresh from the screen each frame keeps every drag
  // away from them, so the view can turn over the top.
  function freeStep(): void {
    camera.up.copy(SCREEN_UP).applyQuaternion(camera.quaternion);
    syncControlsWithUp();
  }

  // Each frame swings camera.up part of the way to the target, so the view tilts smoothly.
  function levelStep(dt: number): void {
    if (freely) {
      freeStep();
      return;
    }
    if (camera.up.angleTo(targetUp) < 1e-6) {
      return;
    }
    camera.up.lerp(targetUp, Math.min(1, dt * LEVEL_SMOOTHING)).normalize();
    syncControlsWithUp();
  }

  function followStep(bodyPos: THREE.Vector3, dt: number): void {
    const moved = bodyPos.clone().sub(lastBodyPos);
    controls.target.add(moved);
    camera.position.add(moved);
    applyWheelZoom(dt);
  }

  return {
    get focused() {
      return focused;
    },

    flyTo(target, distance, side) {
      const bodyPos = target.position(new THREE.Vector3());
      const fromBody = camera.position.clone().sub(bodyPos);

      focused = target;
      flight.progress = 0;
      flight.startSide.copy(fromBody).normalize();
      flight.startDistance = fromBody.length();
      flight.startLook.subVectors(controls.target, camera.position).normalize();
      flight.endSide.copy(side ?? flight.startLook.clone().negate()); // default: arrive looking the way the camera already was
      flight.endDistance = distance ?? target.radius * 5;
      controls.minDistance = 0;
      pendingZoom = 0;
    },

    follow(target) {
      focused = target;
      flight.progress = 1;
      controls.minDistance = closestApproach();
      target.position(lastBodyPos);
    },

    levelTo(up) {
      targetUp.copy(up).normalize();
      freely = false;
    },

    rotateFreely() {
      freely = true;
    },

    update(dt) {
      levelStep(dt);

      const bodyPos = focused.position(new THREE.Vector3());
      if (flying()) {
        flyStep(bodyPos, dt);
      } else {
        followStep(bodyPos, dt);
      }
      lastBodyPos.copy(bodyPos);
    },
  };
}
