import * as THREE from 'three';
import { KM } from '../astro/constants';
import sunSurfaceVert from '../shaders/sunSurface.vert?raw';
import sunSurfaceFrag from '../shaders/sunSurface.frag?raw';

const GRANULE_KM = 1400; // typical granule, ~1000–1500 km across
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
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: sunSurfaceVert, fragmentShader: sunSurfaceFrag });

  return {
    material,

    moveTo(simMs) {
      uniforms.uHourPhase.value = (((simMs % HOUR_MS) + HOUR_MS) % HOUR_MS) / HOUR_MS;
    },
  };
}
