import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { SceneBody } from './scene/solarSystem';

/** Flies to a body (turning towards it while zooming in, in log distance) and then follows it; the wheel zooms smoothly. */
export interface CameraRig {
  readonly focused: SceneBody;
  /** Fly to a body, ending `distance` away (default: 5 radii). */
  flyTo(target: SceneBody, distance?: number): void;
  /** Follow a body from where the camera is now, without flying. */
  follow(target: SceneBody): void;
  update(dt: number): void;
}

/** A flight from where the camera was to a body: turn towards it and zoom in, the two overlapping. */
interface Flight {
  progress: number; // 0 → 1
  startPosition: THREE.Vector3;
  startDirection: THREE.Vector3;
  endDistance: number;
}

const FLIGHT_SECONDS = 2.5;
// Parts of the flight (0 → 1) spent turning and zooming. They overlap so the motion never comes to a stop in between.
const TURN_PHASE = { start: 0, end: 0.45 };
const ZOOM_PHASE = { start: 0.15, end: 1 };
const MAX_DISTANCE = 3e8; // ~2000 AU: room for 10-year galactic trails
const CLOSEST_APPROACH = 1.1; // in body radii
const WHEEL_ZOOM_PER_PIXEL = 0.0025; // log-distance per pixel of wheel movement
const WHEEL_SMOOTHING = 10; // per second

const smoothstep = (progress: number): number => progress * progress * (3 - 2 * progress);

/** How far through a phase the flight is, eased in and out (0 before it starts, 1 after it ends). */
function phaseProgress(flight: Flight, phase: { start: number; end: number }): number {
  return smoothstep(THREE.MathUtils.clamp((flight.progress - phase.start) / (phase.end - phase.start), 0, 1));
}

/** The view direction swings from where the camera was looking to the body. */
function turnedDirection(flight: Flight, towardsBody: THREE.Vector3): THREE.Vector3 {
  const turned = phaseProgress(flight, TURN_PHASE);
  const fullTurn = new THREE.Quaternion().setFromUnitVectors(flight.startDirection, towardsBody);
  return flight.startDirection.clone().applyQuaternion(new THREE.Quaternion().slerp(fullTurn, turned));
}

/** The camera approaches along its line to the body, with distance interpolated in log space. */
function zoomedDistance(flight: Flight, bodyPos: THREE.Vector3): number {
  const zoomed = phaseProgress(flight, ZOOM_PHASE);
  const startDistance = flight.startPosition.distanceTo(bodyPos);
  return Math.exp(THREE.MathUtils.lerp(Math.log(startDistance), Math.log(flight.endDistance), zoomed));
}

export function createCameraRig(camera: THREE.PerspectiveCamera, controls: OrbitControls, inputElements: HTMLElement[]): CameraRig {
  let focused: SceneBody;
  let pendingZoom = 0; // log-distance still to zoom
  const flight: Flight = { progress: 1, startPosition: new THREE.Vector3(), startDirection: new THREE.Vector3(), endDistance: 1 };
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

    const towardsBody = bodyPos.clone().sub(flight.startPosition).normalize();
    const distance = zoomedDistance(flight, bodyPos);
    camera.position.copy(bodyPos).addScaledVector(towardsBody, -distance);
    controls.target.copy(camera.position).addScaledVector(turnedDirection(flight, towardsBody), distance);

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

    flyTo(target, distance) {
      focused = target;
      flight.progress = 0;
      flight.startPosition.copy(camera.position);
      flight.startDirection.subVectors(controls.target, camera.position).normalize();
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

    update(dt) {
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
