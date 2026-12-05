import * as THREE from 'three';
import { SUN_RESOLVED_DEFINES } from './sunSurface';
import { AU } from '../astro/constants';
import sunGlareVert from '../shaders/sunGlare.vert?raw';
import sunGlareFrag from '../shaders/sunGlare.frag?raw';

export interface SunGlare {
  /** Match the glare to where the Sun is, seen from this camera, and how much of its disk shows (1 = all). */
  updateFor(camera: THREE.PerspectiveCamera, sunVisible: number): void;
}

const MAX_HALO_DEG = 25;
const CORONA_EXTENT_IN_RADII = 4; // beyond ~3 solar radii from the centre the K-corona is too faint to matter
// The corona's whole light is ~1e-6 of the photosphere's, so even a sliver of uncovered Sun outshines it: the eye
// adapts to whatever is brightest. Its displayed strength is relative to the photosphere still showing.
const CORONA_SHARE_OF_SUNLIGHT = 1e-6;

/**
 * Glare strength at a distance from the Sun. At 1 AU: saturated to ~0.4° beyond the limb, ~16% at 1°, gone by ~5°.
 * The floor keeps the Sun a dazzling point from the outer planets; the cap (≈ the glare at Mercury's orbit) stops it
 * swamping the view up close, where the eye is saturated anyway.
 */
function glareFlux(distance: number): number {
  return Math.min(0.008 / (distance / AU) ** 2 + 0.0005, 0.06);
}

/** How far out the halo reaches: where the dominant 1/θ² term (≈10·flux/θ²) drops to ~0.002. */
function haloExtentDeg(flux: number): number {
  return Math.min(MAX_HALO_DEG, Math.sqrt(5000 * flux));
}

/** Depth-buffer value, as three.js's logarithmic depth writes it, for a distance along the view axis. */
function logarithmicDepth(distance: number, camera: THREE.PerspectiveCamera): number {
  return Math.log2(1 + distance) / Math.log2(camera.far + 1);
}

/**
 * Sun glare from the human eye's point-spread function (Spencer, Shirley, Zimmerman & Greenberg 1995,
 * "Physically-Based Glare Effects for Digital Images", photopic weights), scaled by the Sun's flux at the camera.
 * Drawn as a full-screen pass (no billboard edges); it writes the depth of the Sun's near surface so
 * planets in front of the Sun still hide it. The same pass draws the corona, which only shows when the disk is covered.
 */
export function createSunGlare(scene: THREE.Scene, sunRadius: number): SunGlare {
  const uniforms = {
    uInverseProjection: { value: new THREE.Matrix4() },
    uSunInView: { value: new THREE.Vector3() }, // the Sun's position in camera space
    uSunRadiusDeg: { value: 0 },
    uFlux: { value: 1 },
    uHaloDeg: { value: 6 },
    uDepth: { value: 0.5 },
    uCoronaGain: { value: 0 },
    uCoronaDeg: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: SUN_RESOLVED_DEFINES,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: sunGlareVert,
    fragmentShader: sunGlareFrag,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  scene.add(mesh);

  return {
    updateFor(camera, sunVisible) {
      const distance = camera.position.length(); // the Sun sits at the origin
      const flux = glareFlux(distance) * sunVisible;
      uniforms.uFlux.value = flux;
      uniforms.uHaloDeg.value = haloExtentDeg(flux);
      uniforms.uSunRadiusDeg.value = THREE.MathUtils.radToDeg(Math.asin(Math.min(1, sunRadius / distance)));
      uniforms.uCoronaDeg.value = uniforms.uSunRadiusDeg.value * (CORONA_EXTENT_IN_RADII - 1);
      uniforms.uCoronaGain.value = 1 / Math.max(sunVisible, CORONA_SHARE_OF_SUNLIGHT);

      camera.updateMatrixWorld();
      uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
      const sunInView = uniforms.uSunInView.value.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
      mesh.visible = sunInView.z < sunRadius; // not entirely behind the camera

      const nearSurface = Math.max((-sunInView.z - sunRadius) * 0.999, camera.near); // slightly in front: no z-fighting with the disk
      uniforms.uDepth.value = logarithmicDepth(nearSurface, camera);
    },
  };
}
