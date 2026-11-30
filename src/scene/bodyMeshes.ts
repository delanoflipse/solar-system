import * as THREE from 'three';
import { SATURN_RING_KM } from '../data/bodies';
import { KM } from '../astro/constants';
import type { TextureLoader } from './textures';

const CLOUD_HEIGHT = 1.008; // cloud shell radius relative to Earth's

function randomWaves(count: number): { dir: THREE.Vector3; freq: number; phase: number }[] {
  return Array.from({ length: count }, () => ({
    dir: new THREE.Vector3().randomDirection(),
    freq: 1 + Math.random() * 3,
    phase: Math.random() * Math.PI * 2,
  }));
}

/** Sphere with low-frequency bumps for irregular asteroids; lumpiness 0 is a plain sphere. */
// shortcut: normals are recomputed per vertex, so a faint seam shows along the UV seam; use mergeVertices + triplanar texturing if it bothers.
export function lumpySphere(radius: number, lumpiness: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(radius, 64, 32);
  if (!lumpiness) {
    return geometry;
  }

  const waves = randomWaves(6);
  const pos = geometry.attributes.position;
  const dir = new THREE.Vector3();
  for (let vertex = 0; vertex < pos.count; vertex++) {
    dir.fromBufferAttribute(pos, vertex).normalize();
    const bump = waves.reduce((sum, wave) => sum + Math.sin(dir.dot(wave.dir) * wave.freq * Math.PI + wave.phase), 0);
    dir.multiplyScalar(radius * (1 + (lumpiness / 3) * bump));
    pos.setXYZ(vertex, dir.x, dir.y, dir.z);
  }

  geometry.computeVertexNormals();
  return geometry;
}

/** Saturn's rings, in Saturn's equatorial plane. */
export function saturnRing(texture: TextureLoader): THREE.Mesh {
  const { inner, outer } = SATURN_RING_KM;
  const geo = new THREE.RingGeometry(inner * KM, outer * KM, 256, 1);

  // The texture is a strip from inner to outer edge, so map UVs by radius.
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let vertex = 0; vertex < pos.count; vertex++) {
    const radiusKm = Math.hypot(pos.getX(vertex), pos.getY(vertex)) / KM;
    uv.setXY(vertex, (radiusKm - inner) / (outer - inner), 0.5);
  }

  const ringTex = texture('2k_saturn_ring_alpha.png');
  const material = new THREE.MeshStandardMaterial({
    map: ringTex,
    alphaMap: ringTex,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  const ring = new THREE.Mesh(geo, material);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

/** A transparent shell just above Earth's surface that rotates with it. */
export function earthClouds(earthRadius: number, texture: TextureLoader): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius * CLOUD_HEIGHT, 64, 32),
    new THREE.MeshStandardMaterial({ alphaMap: texture('2k_earth_clouds.jpg', false), transparent: true, depthWrite: false, roughness: 1 }),
  );
}
