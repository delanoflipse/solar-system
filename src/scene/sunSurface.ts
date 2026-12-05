import * as THREE from 'three';
import { KM } from '../astro/constants';
import sunSurfaceVert from '../shaders/sunSurface.vert?raw';
import sunSurfaceFrag from '../shaders/sunSurface.frag?raw';

const GRANULE_KM = 1400; // typical granule, ~1000–1500 km across

/**
 * Over this range of the Sun's apparent radius the eye stops being dazzled by its glare and adapts to its disk: the
 * glare fades, and the disk goes from saturated white to showing its limb darkening. Shared by both shaders so the
 * disk never looks dull inside its own glare. Mercury sees a 0.7° radius, so the glow lasts until well inside its orbit.
 */
export const SUN_RESOLVED_DEFINES = { SUN_RESOLVED_FROM_DEG: '2.0', SUN_RESOLVED_TO_DEG: '8.0' };
const HOUR_MS = 3600000;

/** The Sun's photosphere: darkened towards the limb, with granulation that boils as time runs. */
export interface SunSurface {
  material: THREE.ShaderMaterial;
  moveTo(simMs: number): void;
}

export function createSunSurface(): SunSurface {
  const uniforms = {
    uGranuleSize: { value: GRANULE_KM * KM },
    uHourPhase: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: SUN_RESOLVED_DEFINES,
    vertexShader: sunSurfaceVert,
    fragmentShader: sunSurfaceFrag,
  });

  return {
    material,

    moveTo(simMs) {
      uniforms.uHourPhase.value = (((simMs % HOUR_MS) + HOUR_MS) % HOUR_MS) / HOUR_MS;
    },
  };
}
