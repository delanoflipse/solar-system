import * as THREE from 'three';
import type { Body } from '../data/bodies';
import { AU, KM } from '../astro/constants';
import { elementsAt, ellipsePoint } from '../astro/kepler';
import { preciseLine, setWorldPositions, type PreciseLine } from './floatingOrigin';

const lineMaterial = (color: string, opacity: number): THREE.LineBasicMaterial =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

// The orbit is drawn as straight segments, each sagging inside the true curve by ≈ a·(2π/n)²/8. Out at Pluto a fixed
// count leaves the line visibly beside the planet, so each orbit gets enough segments to keep the sag under this
// fraction of its body's radius.
const MAX_SAG_IN_RADII = 0.1;

/** Segments needed so the chord sag (worst case ≈ a·(2π/n)²/8) stays under MAX_SAG_IN_RADII. */
function segmentCount(semiMajorAxis: number, bodyRadius: number): number {
  return Math.ceil(Math.PI * Math.sqrt(semiMajorAxis / (2 * MAX_SAG_IN_RADII * bodyRadius)));
}

function ellipsePositions(body: Body, centuries: number): Float64Array {
  const elements = elementsAt(body.elements!, body.rates!, centuries);
  const count = segmentCount(elements.semiMajorAxis * AU, body.radiusKm * KM);
  const positions = new Float64Array(count * 3);
  const point = new THREE.Vector3();
  for (let index = 0; index < count; index++) {
    ellipsePoint(elements, (index / count) * Math.PI * 2, point).toArray(positions, index * 3);
  }
  return positions;
}

/** Sun-centred orbit ellipse, from the body's elements as they are `centuries` Julian centuries after J2000. */
export function orbitLine(body: Body, centuries: number, opacity = 0.35): PreciseLine {
  return preciseLine(ellipsePositions(body, centuries), lineMaterial(body.color, opacity));
}

/** Redraw the orbit from the elements as they are now (slowly changing elements move the ellipse over time). */
export function redrawOrbit(orbit: PreciseLine, body: Body, centuries: number): void {
  setWorldPositions(orbit, ellipsePositions(body, centuries));
}

/** Circular orbit of the given radius in the local XZ plane. */
export function circleLine(radius: number, color: string): THREE.LineLoop {
  const pts = new THREE.EllipseCurve(0, 0, radius, radius).getSpacedPoints(1024).map((point) => new THREE.Vector3(point.x, 0, -point.y));
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), lineMaterial(color, 0.3));
}
