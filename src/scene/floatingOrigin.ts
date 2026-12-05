import * as THREE from 'three';

/**
 * GPUs store vertices as 32-bit floats (~7 significant digits). Out at Pluto (~6e6 scene units from the Sun) that is
 * only ~0.5 units (500 km) of precision, which shows as shaking when the camera is close. Lines in Sun-centred
 * coordinates therefore keep their vertices in double precision and upload them relative to an origin near the camera,
 * so the numbers the GPU sees nearby are small and exact.
 */

/** A line whose vertices are world positions kept in double precision. */
export interface PreciseLine {
  line: THREE.Line;
  worldPositions: Float64Array;
}

export interface FloatingOrigin {
  readonly position: THREE.Vector3;
  /** Keep these lines precise near the camera from now on. */
  track(lines: PreciseLine[]): void;
  /** Move the origin to the camera once it has drifted far compared with how closely the camera is looking. */
  follow(cameraPos: THREE.Vector3, viewDistance: number): void;
}

// Float32 error grows as ~6e-8 × distance from the origin; it stays below a pixel (~viewDistance / 1000) up to
// ~16,000 view distances away. Re-centring at 1000 leaves a wide margin.
const MAX_DRIFT_IN_VIEW_DISTANCES = 1000;

export function preciseLine(worldPositions: Float64Array, material: THREE.Material, closed = true): PreciseLine {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(worldPositions), 3));
  return { line: closed ? new THREE.LineLoop(geo, material) : new THREE.Line(geo, material), worldPositions };
}

function uploadRelativeTo(origin: THREE.Vector3, { line, worldPositions }: PreciseLine): void {
  const attr = line.geometry.attributes.position as THREE.BufferAttribute;
  for (let vertex = 0; vertex < attr.count; vertex++) {
    const offset = vertex * 3;
    attr.setXYZ(vertex, worldPositions[offset] - origin.x, worldPositions[offset + 1] - origin.y, worldPositions[offset + 2] - origin.z);
  }
  attr.needsUpdate = true;
  line.position.copy(origin); // three.js combines this with the camera in double precision on the CPU
}

/** Swap in new world positions (same vertex count), keeping the line's current origin. */
export function setWorldPositions(precise: PreciseLine, worldPositions: Float64Array): void {
  precise.worldPositions = worldPositions;
  uploadRelativeTo(precise.line.position.clone(), precise);
}

export function createFloatingOrigin(): FloatingOrigin {
  const position = new THREE.Vector3();
  const lines: PreciseLine[] = [];

  return {
    position,

    track(newLines) {
      lines.push(...newLines);
      for (const line of newLines) {
        uploadRelativeTo(position, line);
      }
    },

    follow(cameraPos, viewDistance) {
      if (cameraPos.distanceTo(position) <= MAX_DRIFT_IN_VIEW_DISTANCES * viewDistance) {
        return;
      }

      position.copy(cameraPos);
      for (const line of lines) {
        uploadRelativeTo(position, line);
      }
    },
  };
}
