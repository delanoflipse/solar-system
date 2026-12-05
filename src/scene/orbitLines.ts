import * as THREE from 'three';
import type { Body } from '../data/bodies';
import { AU, KM } from '../astro/constants';
import { eccentricAnomaly, elementsAt, ellipsePoint } from '../astro/kepler';
import { preciseLine, setWorldPositions, type PreciseLine } from './floatingOrigin';

const lineMaterial = (color: string, opacity: number): THREE.LineBasicMaterial =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

// The orbit is drawn as straight segments, each sagging inside the true curve by ≈ a·(2π/n)²/8. Out at Pluto a fixed
// count leaves the line visibly beside the planet, so each orbit gets enough segments to keep the sag under this
// fraction of its body's radius on average.
const MAX_SAG_IN_RADII = 0.1;
// Where the body is, vertices are packed this much closer than average, so the sag there is 1% of that: a body sliding
// along sagging chords would otherwise wobble against its line, which shows as shaking on the fast inner planets.
const NEAR_BODY_SPACING = 0.1;

/** Segments needed so the chord sag (worst case ≈ a·(2π/n)²/8) stays under MAX_SAG_IN_RADII. */
function segmentCount(semiMajorAxis: number, bodyRadius: number): number {
  return Math.ceil(Math.PI * Math.sqrt(semiMajorAxis / (2 * MAX_SAG_IN_RADII * bodyRadius)));
}

/** Eccentric anomaly for a fraction (−½…½) of the way round, measured from the body: dense near it, sparse opposite. */
function anomalyAround(bodyAnomaly: number, fraction: number): number {
  return bodyAnomaly + 2 * Math.PI * (NEAR_BODY_SPACING * fraction + (1 - NEAR_BODY_SPACING) * 4 * fraction ** 3);
}

function ellipsePositions(body: Body, centuries: number): Float64Array {
  const elements = elementsAt(body.elements!, body.rates!, centuries);
  const count = segmentCount(body.elements!.semiMajorAxis * AU, body.radiusKm * KM); // fixed: the buffer keeps its size
  const bodyAnomaly = eccentricAnomaly(elements);
  const positions = new Float64Array(count * 3);
  const point = new THREE.Vector3();
  for (let index = 0; index < count; index++) {
    ellipsePoint(elements, anomalyAround(bodyAnomaly, index / count - 0.5), point).toArray(positions, index * 3);
  }
  return positions;
}

/** Sun-centred orbit ellipse, from the body's elements as they are `centuries` Julian centuries after J2000. */
export function orbitLine(body: Body, centuries: number, opacity = 0.35): PreciseLine {
  return preciseLine(ellipsePositions(body, centuries), lineMaterial(body.color, opacity));
}

/** Redraw the orbit around where the body is now, from the elements as they are now (they change slowly). */
export function redrawOrbit(orbit: PreciseLine, body: Body, centuries: number): void {
  setWorldPositions(orbit, ellipsePositions(body, centuries));
}

const PATH_POINTS = 1024; // sag stays under ~20 km even for Iapetus' 3.6 million km orbit

/** An empty line for a moon's path around its planet, in the planet's frame; fill it with `tracePath`. */
export function pathLine(color: string): THREE.LineLoop {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PATH_POINTS * 3), 3));
  return new THREE.LineLoop(geometry, lineMaterial(color, 0.3));
}

/**
 * Trace one orbit's worth of a moon's path, half before and half after `centreMs`. The line is the path the moon
 * really takes, perturbations and all, so the moon stays on it for half an orbit either side.
 */
export function tracePath(
  line: THREE.LineLoop,
  positionAt: (simMs: number, out: THREE.Vector3) => THREE.Vector3,
  centreMs: number,
  periodMs: number,
): void {
  const attribute = line.geometry.attributes.position as THREE.BufferAttribute;
  const point = new THREE.Vector3();
  for (let index = 0; index < PATH_POINTS; index++) {
    positionAt(centreMs + (index / PATH_POINTS - 0.5) * periodMs, point);
    attribute.setXYZ(index, point.x, point.y, point.z);
  }
  attribute.needsUpdate = true;
  line.geometry.computeBoundingSphere();
}
