import * as THREE from 'three';
import { elementsAt, ellipsePoint, type Elements } from '../astro/kepler';
import { preciseLine, type PreciseLine } from './floatingOrigin';

const lineMaterial = (color: string, opacity: number): THREE.LineBasicMaterial =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

/** Sun-centred orbit ellipse from the elements as they are `centuries` Julian centuries after J2000. */
export function orbitLine(j2000: Elements, rates: Elements, centuries: number, color: string, opacity = 0.35): PreciseLine {
  const elements = elementsAt(j2000, rates, centuries);
  const count = 4096; // dense enough that the chord sag stays well below a planet radius
  const worldPositions = new Float64Array(count * 3);
  const point = new THREE.Vector3();
  for (let index = 0; index < count; index++) {
    ellipsePoint(elements, (index / count) * Math.PI * 2, point).toArray(worldPositions, index * 3);
  }
  return preciseLine(worldPositions, lineMaterial(color, opacity));
}

/** Circular orbit of the given radius in the local XZ plane. */
export function circleLine(radius: number, color: string): THREE.LineLoop {
  const pts = new THREE.EllipseCurve(0, 0, radius, radius).getSpacedPoints(1024).map((point) => new THREE.Vector3(point.x, 0, -point.y));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMaterial(color, 0.3));
}
