import * as THREE from 'three';
import { DEFAULT_ALBEDO } from '../data/bodies';
import { absoluteMagnitude, apparentMagnitude, litFraction } from '../astro/photometry';
import { radiusOf, type SceneBody } from './solarSystem';

/** Every body as a glowing point whose brightness follows its real apparent magnitude; fades out once its disk is visible. */
export interface PointsOfLight {
  update(camera: THREE.Camera, pxPerRad: number, limit: number): void;
}

function glowTexture(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.08, 'rgba(255,250,235,0.9)');
  gradient.addColorStop(0.2, 'rgba(255,225,170,0.35)');
  gradient.addColorStop(0.45, 'rgba(255,190,110,0.08)');
  gradient.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

export function createPointsOfLight(bodies: SceneBody[]): PointsOfLight {
  const map = glowTexture();
  const white = new THREE.Color(0xffffff);
  const dots = bodies.map((sceneBody) => {
    const { body, anchor } = sceneBody;
    const color = new THREE.Color(body.color).lerp(white, 0.6);
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    );
    anchor.add(sprite);
    return { sceneBody, sprite, absMag: absoluteMagnitude(body.radiusKm, body.albedo ?? DEFAULT_ALBEDO) };
  });
  const pos = new THREE.Vector3();

  return {
    update(camera, pxPerRad, limit) {
      for (const { sceneBody, sprite, absMag } of dots) {
        sceneBody.anchor.getWorldPosition(pos);
        const dist = camera.position.distanceTo(pos);
        const excess = limit - apparentMagnitude(absMag, pos.length(), dist, litFraction(pos, camera.position)); // magnitudes above the eye's limit
        const diskPx = (radiusOf(sceneBody) / dist) * pxPerRad;
        sprite.material.opacity = THREE.MathUtils.clamp(excess / 1.5, 0, 1) * THREE.MathUtils.clamp(1 - (diskPx - 1) / 3, 0, 1);
        sprite.visible = sprite.material.opacity > 0;
        sprite.scale.setScalar(((2 + 1.2 * THREE.MathUtils.clamp(excess, 0, 8)) * dist) / pxPerRad);
      }
    },
  };
}
