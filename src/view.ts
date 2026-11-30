import * as THREE from 'three';
import { DEG } from './astro/constants';

/** What the camera sees: where things land on screen and how big they look. */
export interface View {
  readonly camera: THREE.PerspectiveCamera;
  readonly screenAreaPx: number;
  /** On-screen size in pixels of a length (scene units) seen from a distance. */
  pixelsFor(length: number, distance: number): number;
  /** The length (scene units) that looks `pixels` big from a distance. */
  lengthFor(pixels: number, distance: number): number;
  /** Whether a point projects onto the screen; a margin above 1 also accepts points just off the edge. */
  isOnScreen(point: THREE.Vector3, margin?: number): boolean;
  distanceTo(point: THREE.Vector3): number;
}

export function createView(camera: THREE.PerspectiveCamera): View {
  const projected = new THREE.Vector3();
  const pixelsPerRadian = (): number => window.innerHeight / 2 / Math.tan((camera.fov * DEG) / 2);

  return {
    camera,

    get screenAreaPx() {
      return window.innerWidth * window.innerHeight;
    },

    pixelsFor(length, distance) {
      return (length / distance) * pixelsPerRadian();
    },

    lengthFor(pixels, distance) {
      return (pixels / pixelsPerRadian()) * distance;
    },

    isOnScreen(point, margin = 1) {
      projected.copy(point).project(camera);
      const inFront = projected.z < 1;
      return inFront && Math.abs(projected.x) < margin && Math.abs(projected.y) < margin;
    },

    distanceTo(point) {
      return camera.position.distanceTo(point);
    },
  };
}
