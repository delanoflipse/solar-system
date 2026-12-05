import * as THREE from 'three';
import { SUN, type Body } from '../data/bodies';
import type { TextureLoader } from './textures';
import earthRoughness from '../shaders/earthRoughness.glsl?raw';
import earthNightLights from '../shaders/earthNightLights.glsl?raw';

/** The Sun's light on a surface square to it, in three.js units: the same everywhere (the eye adapts instead). */
export const SUNLIGHT_IRRADIANCE = 2.5;

// PBR: water reflects ~2% head-on rising towards the limb (Fresnel); wave roughness spreads the sunglint into a soft patch.
function earthMaterial(texture: TextureLoader): THREE.Material {
  const material = new THREE.MeshStandardMaterial({
    map: texture('2k_earth_daymap.jpg'),
    roughnessMap: texture('earth_specular_2048.jpg', false), // white = ocean; remapped in earthRoughness.glsl
    normalMap: texture('earth_normal_2048.jpg', false),
    normalScale: new THREE.Vector2(0.6, 0.6),
    emissiveMap: texture('2k_earth_nightmap.jpg'),
    emissive: 0xffffff,
    roughness: 1,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', earthRoughness)
      .replace('#include <emissivemap_fragment>', earthNightLights);
  };
  return material;
}

export function bodyMaterial(body: Body, texture: TextureLoader): THREE.Material {
  if (body === SUN) {
    return new THREE.MeshBasicMaterial({ map: texture(body.texture!) });
  }
  if (body.name === 'Earth') {
    return earthMaterial(texture);
  }
  return new THREE.MeshStandardMaterial({
    map: body.texture ? texture(body.texture) : null,
    color: body.texture ? (body.tint ?? 0xffffff) : body.color,
    roughness: 1,
    metalness: 0,
  });
}
