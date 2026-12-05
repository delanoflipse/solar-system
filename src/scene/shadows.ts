import * as THREE from 'three';
import type { SceneBody } from './solarSystem';
import sunShadow from '../shaders/sunShadow.glsl?raw';
import sunShadowApply from '../shaders/sunShadowApply.glsl?raw';

const MAX_OCCLUDERS = 8; // sunShadow.glsl: enough for Saturn's rings, shadowed by Saturn and its seven moons

/** Rings that shadow their planet: their plane (centre and normal), radii (scene units) and opacity map. */
export interface Ring {
  centre: SceneBody;
  normal(out: THREE.Vector3): THREE.Vector3;
  innerRadius: number;
  outerRadius: number;
  texture: THREE.Texture;
}

/** Shadows the bodies cast on each other: eclipses, moon shadows on planets, Saturn and its rings shadowing each other. */
export interface Shadows {
  /** Let these bodies (and a ring) block the Sun from a material's surface. */
  receive(material: THREE.Material, casters: SceneBody[], ring?: Ring): void;
  /** Point every shadow where it falls, in this camera's view space. */
  updateFor(camera: THREE.Camera): void;
}

interface Receiver {
  casters: SceneBody[];
  ring?: Ring;
  uniforms: ReturnType<typeof shadowUniforms>;
}

function shadowUniforms(sunRadius: number, ring?: Ring) {
  return {
    uSunCentre: { value: new THREE.Vector3() },
    uSunRadius: { value: sunRadius },
    uOccluders: { value: Array.from({ length: MAX_OCCLUDERS }, () => new THREE.Vector4()) },
    uOccluderCount: { value: 0 },
    uRingCentre: { value: new THREE.Vector3() },
    uRingNormal: { value: new THREE.Vector3(0, 1, 0) },
    uRingRadii: { value: new THREE.Vector2(ring?.innerRadius ?? 0, ring?.outerRadius ?? 0) },
    uRingMap: { value: ring?.texture ?? null },
  };
}

/** Add the shadow code to a standard material, keeping whatever it already changes in its shaders. */
function addShadowCode(material: THREE.Material, uniforms: Receiver['uniforms']): void {
  const previous = material.onBeforeCompile.bind(material);
  const previousKey = material.customProgramCacheKey(); // taken now: by default it is the onBeforeCompile source
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${sunShadow}`)
      .replace('#include <lights_fragment_end>', sunShadowApply);
  };
  material.customProgramCacheKey = () => `${previousKey}|sunShadow`;
}

export function createShadows(sunRadius: number): Shadows {
  const receivers: Receiver[] = [];
  const world = new THREE.Vector3();

  function placeOccluders({ casters, uniforms }: Receiver, toView: THREE.Matrix4): void {
    const count = Math.min(casters.length, MAX_OCCLUDERS);
    for (let index = 0; index < count; index++) {
      casters[index].position(world).applyMatrix4(toView);
      uniforms.uOccluders.value[index].set(world.x, world.y, world.z, casters[index].radius);
    }
    uniforms.uOccluderCount.value = count;
  }

  function placeRing(ring: Ring, uniforms: Receiver['uniforms'], toView: THREE.Matrix4): void {
    ring.centre.position(uniforms.uRingCentre.value).applyMatrix4(toView);
    ring.normal(uniforms.uRingNormal.value).transformDirection(toView);
  }

  return {
    receive(material, casters, ring) {
      const uniforms = shadowUniforms(sunRadius, ring);
      addShadowCode(material, uniforms);
      receivers.push({ casters, ring, uniforms });
    },

    updateFor(camera) {
      camera.updateMatrixWorld();
      const toView = camera.matrixWorldInverse;
      for (const receiver of receivers) {
        receiver.uniforms.uSunCentre.value.set(0, 0, 0).applyMatrix4(toView); // the Sun sits at the origin
        placeOccluders(receiver, toView);
        if (receiver.ring) {
          placeRing(receiver.ring, receiver.uniforms, toView);
        }
      }
    },
  };
}
