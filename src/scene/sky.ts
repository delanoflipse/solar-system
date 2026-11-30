import * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { DEG } from '../astro/constants';
import { NAKED_EYE_LIMIT } from '../astro/photometry';
import { SCENE_TO_GALACTIC, equatorialToScene } from '../astro/coordinates';
import milkyWayVert from '../shaders/milkyWay.vert?raw';
import milkyWayFrag from '../shaders/milkyWay.frag?raw';
import starsVert from '../shaders/stars.vert?raw';
import pointOfLightFrag from '../shaders/pointOfLight.frag?raw';

/** Distance of the sky's stars and markers from the viewer; the sky moves with the viewer, so this is "infinity". */
const SKY_RADIUS = 4e7;

/** Everything at infinity: the Milky Way photo, catalogue stars, and markers such as the galactic centre. */
export interface Sky {
  /** HYG catalogue stars. */
  stars: THREE.Points;
  /** Photo panorama of the Milky Way and its stars. */
  milkyWay: THREE.Mesh;
  /** 1 shows the photo as-is. */
  setMilkyWayBrightness(gain: number): void;
  /** Catalogue stars fainter than this magnitude are invisible. */
  setFaintestStar(magnitude: number): void;
  /** Pin a label to a direction in the sky. */
  addMarker(label: CSS2DObject, direction: THREE.Vector3): void;
  /** Keep the sky centred on the viewer so it never gets closer. */
  centreOn(point: THREE.Vector3): void;
}

// B–V colour index → blackbody temperature (Ballesteros 2012) → RGB (Tanner Helland's fit).
function starColor(bv: number): THREE.Color {
  const kelvin100 = (4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62))) / 100; // temperature / 100 K
  const red = kelvin100 <= 66 ? 255 : 329.698727446 * (kelvin100 - 60) ** -0.1332047592;
  const green = kelvin100 <= 66 ? 99.4708025861 * Math.log(kelvin100) - 161.1195681661 : 288.1221695283 * (kelvin100 - 60) ** -0.0755148492;
  const blue = kelvin100 >= 66 ? 255 : kelvin100 <= 19 ? 0 : 138.5177312231 * Math.log(kelvin100 - 10) - 305.0447927307;
  const unit = (channel: number) => THREE.MathUtils.clamp(channel, 0, 255) / 255;
  // The eye sees star colours only faintly at night: keep half the saturation.
  return new THREE.Color().setRGB(unit(red), unit(green), unit(blue), THREE.SRGBColorSpace).lerp(new THREE.Color(1, 1, 1), 0.5);
}

function createMilkyWay(panorama: THREE.Texture): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  panorama.wrapS = THREE.RepeatWrapping; // filtering wraps across the l = ±180° edge
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(SKY_RADIUS * 1.25, 64, 32),
    new THREE.ShaderMaterial({
      uniforms: { uPanorama: { value: panorama }, uSceneToGalactic: { value: SCENE_TO_GALACTIC }, uGain: { value: 1 } },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: milkyWayVert,
      fragmentShader: milkyWayFrag,
    }),
  );
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return mesh;
}

// Catalogue rows are flat [raHours, decDeg, mag, colorIndexBV, ...] (scripts/build-stars.mjs).
function createStars(): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const geo = new THREE.BufferGeometry();
  const stars = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      uniforms: { uFaintestMag: { value: NAKED_EYE_LIMIT }, uPixelRatio: { value: window.devicePixelRatio } },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: starsVert,
      fragmentShader: pointOfLightFrag,
    }),
  );
  stars.frustumCulled = false;

  fetch('stars.json')
    .then((response) => response.json() as Promise<number[]>)
    .then((data) => {
      const count = data.length / 4;
      const pos = new Float32Array(count * 3),
        col = new Float32Array(count * 3),
        mag = new Float32Array(count);
      const dir = new THREE.Vector3();
      for (let star = 0; star < count; star++) {
        const [raHours, decDeg, magnitude, bv] = data.slice(star * 4, star * 4 + 4);
        equatorialToScene(raHours * 15 * DEG, decDeg * DEG, dir)
          .multiplyScalar(SKY_RADIUS)
          .toArray(pos, star * 3);
        starColor(bv).toArray(col, star * 3);
        mag[star] = magnitude;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
    })
    .catch((error) => console.error('Star catalogue failed to load (run scripts/fetch-textures.sh)', error));
  return stars;
}

/**
 * Night sky: a sharp galactic-coordinate photo panorama (Milky Way plus its baked-in stars), and optionally the
 * HYG catalogue stars (real positions, magnitudes, colours) that follow the eye's adaptation.
 */
export function createSky(scene: THREE.Scene, panorama: THREE.Texture): Sky {
  const milkyWay = createMilkyWay(panorama);
  const stars = createStars();
  const group = new THREE.Group();
  group.add(milkyWay, stars);
  scene.add(group);

  return {
    stars,
    milkyWay,

    setMilkyWayBrightness(gain) {
      milkyWay.material.uniforms.uGain.value = gain;
    },

    setFaintestStar(magnitude) {
      stars.material.uniforms.uFaintestMag.value = magnitude;
    },

    addMarker(label, direction) {
      label.position.copy(direction).normalize().multiplyScalar(SKY_RADIUS);
      group.add(label);
    },

    centreOn(point) {
      group.position.copy(point);
    },
  };
}
