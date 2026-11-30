import * as THREE from 'three';
import { AU } from '../astro/constants';
import sunGlareVert from '../shaders/sunGlare.vert?raw';
import sunGlareFrag from '../shaders/sunGlare.frag?raw';

export interface SunGlare {
  mesh: THREE.Mesh;
  update(camera: THREE.PerspectiveCamera): void;
}

/**
 * Sun glare from the human eye's point-spread function (Spencer, Shirley, Zimmerman & Greenberg 1995,
 * "Physically-Based Glare Effects for Digital Images", photopic weights), scaled by the Sun's flux at the camera.
 * Drawn as a full-screen pass (no billboard edges); it writes the depth of the Sun's near surface so
 * planets in front of the Sun still hide it.
 */
export function createSunGlare(sunRadius: number): SunGlare {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uProjInv: { value: new THREE.Matrix4() },
      uSunView: { value: new THREE.Vector3() },
      uAngR: { value: 0 },
      uFlux: { value: 1 },
      uMaxDeg: { value: 6 },
      uDepth: { value: 0.5 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: sunGlareVert,
    fragmentShader: sunGlareFrag,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  const sunView = new THREE.Vector3();

  return {
    mesh,
    update(camera) {
      const dist = camera.position.length(); // Sun at the origin
      const angR = Math.asin(Math.min(1, sunRadius / dist));
      // At 1 AU: saturated to ~0.4° beyond the limb, ~16% at 1°, gone by ~5°. The floor keeps the Sun a dazzling
      // point from the outer planets; the cap (≈ the glare at Mercury's orbit) stops it swamping the view up close,
      // where the eye is saturated anyway.
      const flux = Math.min(0.008 / (dist / AU) ** 2 + 0.0005, 0.06);
      // Halo extent: where the dominant 1/θ² term (≈10·flux/θ²) drops to ~0.002.
      mat.uniforms.uMaxDeg.value = Math.min(25, Math.sqrt(5000 * flux));
      mat.uniforms.uFlux.value = flux;
      mat.uniforms.uAngR.value = THREE.MathUtils.radToDeg(angR);

      camera.updateMatrixWorld();
      mat.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
      sunView.set(0, 0, 0).applyMatrix4(camera.matrixWorldInverse);
      mat.uniforms.uSunView.value.copy(sunView);
      // Logarithmic depth (as three.js writes it) of the Sun's near surface along the view axis.
      const depth = Math.max((-sunView.z - sunRadius) * 0.999, camera.near); // slightly in front: no z-fighting with the disk
      mat.uniforms.uDepth.value = Math.log2(1 + depth) / Math.log2(camera.far + 1);
      mesh.visible = sunView.z < sunRadius; // Sun not entirely behind the camera
    },
  };
}
