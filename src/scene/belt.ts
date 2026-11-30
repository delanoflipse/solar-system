import * as THREE from 'three';
import { AU, centuriesSinceJ2000 } from '../astro/constants';
import { keplerPosition, type Elements } from '../astro/kepler';
import { NAKED_EYE_LIMIT } from '../astro/photometry';
import beltVert from '../shaders/belt.vert?raw';
import pointOfLightFrag from '../shaders/pointOfLight.frag?raw';

export interface Belt {
  points: THREE.Points;
  /** limit: faintest magnitude the eye sees now; map: show every asteroid as a faint dot. */
  update(simMs: number, limit: number, map: boolean): void;
}

/**
 * ~8,900 numbered asteroids (H < 13, JPL SBDB) as points of light on their real orbits.
 * Brightness follows the same apparent-magnitude model as the planets' points of light, so in realistic
 * mode only the ones the eye could see show; in map mode every asteroid shows as a faint dot.
 */
export function createBelt(): Belt {
  const orbits: { elements: Elements; rates: Elements }[] = [];
  const geo = new THREE.BufferGeometry();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uLimit: { value: NAKED_EYE_LIMIT },
      uMap: { value: 1 },
      uAU: { value: AU },
      uPixelRatio: { value: window.devicePixelRatio },
    },
    defines: { LN10: '2.302585093' },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: beltVert,
    fragmentShader: pointOfLightFrag,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  // Rows are flat [a, e, I, L, peri, node, mean motion per century, H, ...] (scripts/build-asteroids.mjs).
  fetch('asteroids.json')
    .then((response) => response.json() as Promise<number[]>)
    .then((data) => {
      const count = data.length / 8;
      const absMags = new Float32Array(count);
      for (let row = 0; row < count; row++) {
        const [semiMajorAxis, eccentricity, inclination, meanLongitude, perihelion, ascendingNode, degPerCentury, absMag] = data.slice(
          row * 8,
          row * 8 + 8,
        );
        orbits.push({
          elements: { semiMajorAxis, eccentricity, inclination, meanLongitude, perihelion, ascendingNode },
          rates: { semiMajorAxis: 0, eccentricity: 0, inclination: 0, meanLongitude: degPerCentury, perihelion: 0, ascendingNode: 0 },
        });
        absMags[row] = absMag;
      }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geo.setAttribute('aAbsMag', new THREE.BufferAttribute(absMags, 1));
    })
    .catch((error) => console.error('Asteroid catalogue failed to load (run scripts/build-asteroids.mjs)', error));

  const pos = new THREE.Vector3();
  return {
    points,
    update(simMs, limit, map) {
      mat.uniforms.uLimit.value = limit;
      mat.uniforms.uMap.value = map ? 1 : 0;
      const attr = geo.attributes.position as THREE.BufferAttribute | undefined;
      if (!attr || !points.parent?.visible) {
        return;
      }
      const centuries = centuriesSinceJ2000(simMs);
      orbits.forEach(({ elements, rates }, index) => {
        keplerPosition(elements, rates, centuries, pos);
        attr.setXYZ(index, pos.x, pos.y, pos.z);
      });
      attr.needsUpdate = true;
    },
  };
}
