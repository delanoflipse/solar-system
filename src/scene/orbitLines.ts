import * as THREE from 'three';
import { elementsAt, ellipsePoint, type Elements } from '../astro/kepler';

const lineMaterial = (color: string, opacity: number): THREE.LineBasicMaterial =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

/** Orbit ellipse from the elements as they are `centuries` Julian centuries after J2000. */
export function orbitLine(j2000: Elements, rates: Elements, centuries: number, color: string, opacity = 0.35): THREE.LineLoop {
  const elements = elementsAt(j2000, rates, centuries);
  const count = 4096; // dense enough that the chord sag stays well below a planet radius
  const pos = new Float32Array(count * 3);
  const point = new THREE.Vector3();
  for (let index = 0; index < count; index++) {
    ellipsePoint(elements, (index / count) * Math.PI * 2, point).toArray(pos, index * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.LineLoop(geo, lineMaterial(color, opacity));
}

/** Circular orbit of the given radius in the local XZ plane. */
export function circleLine(radius: number, color: string): THREE.LineLoop {
  const pts = new THREE.EllipseCurve(0, 0, radius, radius).getSpacedPoints(1024).map((point) => new THREE.Vector3(point.x, 0, -point.y));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMaterial(color, 0.3));
}
