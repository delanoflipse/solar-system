import * as THREE from 'three';
import { DEFAULT_ALBEDO } from '../data/bodies';
import { absoluteMagnitude, apparentMagnitude, litFraction } from '../astro/photometry';
import type { View } from '../view';
import type { SceneBody } from './solarSystem';

/** Every body as a glowing point whose brightness follows its real apparent magnitude; fades out once its disk is visible. */
export interface PointsOfLight {
  /** Bodies fainter than `faintestMagnitude` vanish. */
  updateBrightness(view: View, faintestMagnitude: number): void;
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

interface Dot {
  sceneBody: SceneBody;
  sprite: THREE.Sprite;
  absMag: number;
}

const FADE_IN_MAGNITUDES = 1.5; // a dot goes from invisible to full brightness over this range
const DISK_TAKES_OVER_PX = [1, 4]; // the dot fades out as the body's disk grows from 1 to 4 px

const pos = new THREE.Vector3();

function createDot(sceneBody: SceneBody, map: THREE.Texture): Dot {
  const { body } = sceneBody;
  const color = new THREE.Color(body.color).lerp(new THREE.Color(0xffffff), 0.6);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  );
  sceneBody.attach(sprite);
  return { sceneBody, sprite, absMag: absoluteMagnitude(body.radiusKm, body.albedo ?? DEFAULT_ALBEDO) };
}

/** How many magnitudes brighter than the eye's limit the body looks right now (negative: too faint to see). */
function brightnessAboveLimit(dot: Dot, view: View, faintestMagnitude: number): number {
  const distance = view.distanceTo(pos);
  const lit = litFraction(pos, view.camera.position);
  return faintestMagnitude - apparentMagnitude(dot.absMag, pos.length(), distance, lit);
}

/** 1 while the body is a point, 0 once its disk is big enough to be seen directly. */
function pointLikeness(dot: Dot, view: View): number {
  const diskPx = view.pixelsFor(dot.sceneBody.radius, view.distanceTo(pos));
  const [start, end] = DISK_TAKES_OVER_PX;
  return THREE.MathUtils.clamp(1 - (diskPx - start) / (end - start), 0, 1);
}

function updateDot(dot: Dot, view: View, faintestMagnitude: number): void {
  dot.sceneBody.position(pos);
  const brightness = brightnessAboveLimit(dot, view, faintestMagnitude);

  const opacity = THREE.MathUtils.clamp(brightness / FADE_IN_MAGNITUDES, 0, 1) * pointLikeness(dot, view);
  dot.sprite.material.opacity = opacity;
  dot.sprite.visible = opacity > 0;

  const sizePx = 2 + 1.2 * THREE.MathUtils.clamp(brightness, 0, 8); // brighter points look bigger
  dot.sprite.scale.setScalar(view.lengthFor(sizePx, view.distanceTo(pos)));
}

export function createPointsOfLight(bodies: SceneBody[]): PointsOfLight {
  const map = glowTexture();
  const dots = bodies.map((sceneBody) => createDot(sceneBody, map));

  return {
    updateBrightness(view, faintestMagnitude) {
      for (const dot of dots) {
        updateDot(dot, view, faintestMagnitude);
      }
    },
  };
}
