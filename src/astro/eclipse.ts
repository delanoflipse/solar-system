import type * as THREE from 'three';

/** A body that can block sunlight: its centre (scene coords, the Sun at the origin) and radius. */
export interface Occluder {
  centre: THREE.Vector3;
  radius: number;
}

/**
 * Fraction of the Sun's disk a body hides, from their angular radii and the angle between their centres (radians).
 * Both are treated as flat disks (their area of overlap), which is exact enough at the Sun's ≤ 1° size seen from
 * anywhere but the Sun's surface. shaders/sunShadow.glsl mirrors this.
 */
export function hiddenFractionOfSun(sunRadius: number, occluderRadius: number, separation: number): number {
  if (separation >= sunRadius + occluderRadius) {
    return 0;
  }
  if (separation <= Math.abs(sunRadius - occluderRadius)) {
    return Math.min(1, (occluderRadius / sunRadius) ** 2);
  }

  const sunHalfAngle = Math.acos((separation ** 2 + sunRadius ** 2 - occluderRadius ** 2) / (2 * separation * sunRadius));
  const occluderHalfAngle = Math.acos((separation ** 2 + occluderRadius ** 2 - sunRadius ** 2) / (2 * separation * occluderRadius));
  const lens =
    sunRadius ** 2 * (sunHalfAngle - Math.sin(2 * sunHalfAngle) / 2) +
    occluderRadius ** 2 * (occluderHalfAngle - Math.sin(2 * occluderHalfAngle) / 2);
  return lens / (Math.PI * sunRadius ** 2);
}

/** Fraction of the Sun's disk visible from a point, with these bodies in the way. */
export function sunlightFraction(observer: THREE.Vector3, sunRadius: number, occluders: Occluder[]): number {
  const towardsSun = observer.clone().negate();
  const sunAngularRadius = Math.asin(Math.min(1, sunRadius / towardsSun.length()));

  return occluders.reduce((visible, { centre, radius }) => {
    const towardsOccluder = centre.clone().sub(observer);
    const distance = towardsOccluder.length();
    if (distance <= radius) {
      return visible; // the observer is inside or on it: it doesn't block its own sky this way
    }
    const occluderAngularRadius = Math.asin(radius / distance);
    return visible * (1 - hiddenFractionOfSun(sunAngularRadius, occluderAngularRadius, towardsSun.angleTo(towardsOccluder)));
  }, 1);
}
