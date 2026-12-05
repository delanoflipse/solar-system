import * as THREE from 'three';
import { KM } from '../astro/constants';
import type { Atmosphere } from '../data/bodies';
import atmosphereVert from '../shaders/atmosphere.vert?raw';
import atmosphereFrag from '../shaders/atmosphere.frag?raw';

/** A shell of air (or haze) around a planet, lit by the Sun. */
export interface AtmosphereShell {
  mesh: THREE.Mesh;
  /** Match the scattering to where the camera and the Sun are, relative to the planet's centre. */
  updateFor(camera: THREE.Camera, planetCentre: THREE.Vector3): void;
}

const SHELL_SEGMENTS = 128; // the shell's polygon edge stays within ~0.03% of its radius

const perUnit = (perKm: [number, number, number]): THREE.Vector3 => new THREE.Vector3(...perKm).divideScalar(KM);

// shortcut: drawn from outside only (front faces), so it vanishes when the camera dips into the air; add a back-face pass for that.
export function createAtmosphere(planetRadiusKm: number, atmosphere: Atmosphere, sunIrradiance: number): AtmosphereShell {
  const topRadius = (planetRadiusKm + atmosphere.heightKm) * KM;
  const uniforms = {
    uCameraOffset: { value: new THREE.Vector3() },
    uTowardsSun: { value: new THREE.Vector3() },
    uSunIrradiance: { value: sunIrradiance },
    uPlanetRadius: { value: planetRadiusKm * KM },
    uTopRadius: { value: topRadius },
    uRayleigh: { value: perUnit(atmosphere.rayleighPerKm) },
    uRayleighHeight: { value: atmosphere.rayleighHeightKm * KM },
    uHazeScattering: { value: perUnit(atmosphere.hazeScatteringPerKm) },
    uHazeExtinction: { value: perUnit(atmosphere.hazeExtinctionPerKm) },
    uHazeHeight: { value: atmosphere.hazeHeightKm * KM },
    uHazeAsymmetry: { value: atmosphere.hazeAsymmetry },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: atmosphereVert,
    fragmentShader: atmosphereFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(topRadius, SHELL_SEGMENTS, SHELL_SEGMENTS / 2), material);
  mesh.renderOrder = 1; // over Earth's clouds

  return {
    mesh,

    updateFor(camera, planetCentre) {
      uniforms.uCameraOffset.value.copy(camera.position).sub(planetCentre);
      uniforms.uTowardsSun.value.copy(planetCentre).negate().normalize(); // the Sun sits at the origin
    },
  };
}
