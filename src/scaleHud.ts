import * as THREE from 'three';
import { KM } from './astro/constants';
import { airlinerTravelSeconds, formatDistance, formatDuration, lightTravelSeconds } from './astro/scale';
import type { SceneBody } from './scene/solarSystem';

/** A few lines that put the focused body's size and distance in human terms: Earths, light time, airliner time. */
export interface ScaleHud {
  describe(focused: SceneBody, cameraPosition: THREE.Vector3): void;
}

const SMALLEST_EARTH_RATIO = 0.01; // below this "× Earth" stops meaning anything (spacecraft)

export function createScaleHud(element: HTMLElement, earth: SceneBody, sun: SceneBody): ScaleHud {
  const focusPosition = new THREE.Vector3();
  const referencePosition = new THREE.Vector3();

  function sizeLine(focused: SceneBody): string {
    const earthRatio = focused.radius / earth.radius;
    const comparison = focused === earth || earthRatio < SMALLEST_EARTH_RATIO ? '' : ` (${Number(earthRatio.toPrecision(2))} × Earth)`;
    return `${focused.body.name}: ${formatDistance((2 * focused.radius) / KM)} across${comparison}`;
  }

  function distanceLine(focused: SceneBody): string {
    const reference = focused === earth ? sun : earth;
    const km = focused.position(focusPosition).distanceTo(reference.position(referencePosition)) / KM;
    const travel = `light takes ${formatDuration(lightTravelSeconds(km))}, an airliner ${formatDuration(airlinerTravelSeconds(km))}`;
    return `${formatDistance(km)} from ${reference.body.name}: ${travel}`;
  }

  function cameraLine(focused: SceneBody, cameraPosition: THREE.Vector3): string {
    const km = cameraPosition.distanceTo(focused.position(focusPosition)) / KM;
    return `You are ${formatDistance(km)} from its centre (${formatDuration(lightTravelSeconds(km))} at light speed)`;
  }

  return {
    describe(focused, cameraPosition) {
      element.textContent = [sizeLine(focused), distanceLine(focused), cameraLine(focused, cameraPosition)].join('\n');
    },
  };
}
