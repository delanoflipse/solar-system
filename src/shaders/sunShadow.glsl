// Sunlight reaching a point, with nearby bodies and Saturn's rings in the way. Everything is in view space.
// hiddenFractionOfSun mirrors astro/eclipse.ts.
#define MAX_OCCLUDERS 8
uniform vec3 uSunCentre;
uniform float uSunRadius;
uniform vec4 uOccluders[MAX_OCCLUDERS]; // xyz = centre, w = radius
uniform int uOccluderCount;
uniform vec3 uRingCentre;
uniform vec3 uRingNormal;
uniform vec2 uRingRadii; // inner, outer; outer = 0 when there is no ring
uniform sampler2D uRingMap;

float angleBetween(vec3 first, vec3 second) {
  return atan(length(cross(first, second)), dot(first, second)); // precise for the tiny angles of a distant Sun
}

float hiddenFractionOfSun(float sunRadius, float occluderRadius, float separation) {
  if (separation >= sunRadius + occluderRadius) {
    return 0.0;
  }
  if (separation <= abs(sunRadius - occluderRadius)) {
    return min(1.0, (occluderRadius / sunRadius) * (occluderRadius / sunRadius));
  }
  float sunHalfAngle = acos(clamp((separation * separation + sunRadius * sunRadius - occluderRadius * occluderRadius) / (2.0 * separation * sunRadius), -1.0, 1.0));
  float occluderHalfAngle = acos(clamp((separation * separation + occluderRadius * occluderRadius - sunRadius * sunRadius) / (2.0 * separation * occluderRadius), -1.0, 1.0));
  float lens = sunRadius * sunRadius * (sunHalfAngle - sin(2.0 * sunHalfAngle) / 2.0)
    + occluderRadius * occluderRadius * (occluderHalfAngle - sin(2.0 * occluderHalfAngle) / 2.0);
  return lens / (PI * sunRadius * sunRadius);
}

// Light let through by the rings where the ray towards the Sun crosses their plane.
float ringTransmission(vec3 point, vec3 towardsSun) {
  float facing = dot(towardsSun, uRingNormal);
  if (uRingRadii.y == 0.0 || abs(facing) < 1e-6) {
    return 1.0;
  }
  float along = dot(uRingCentre - point, uRingNormal) / facing;
  if (along <= 0.0) {
    return 1.0;
  }
  float radius = length(point + towardsSun * along - uRingCentre);
  if (radius < uRingRadii.x || radius > uRingRadii.y) {
    return 1.0;
  }
  vec4 ring = texture2D(uRingMap, vec2((radius - uRingRadii.x) / (uRingRadii.y - uRingRadii.x), 0.5));
  return 1.0 - ring.a * ring.g; // the ring material's opacity: map alpha × alphaMap (green)
}

float sunlightAt(vec3 point) {
  vec3 toSun = uSunCentre - point;
  float sunAngularRadius = asin(min(1.0, uSunRadius / length(toSun)));
  float visible = ringTransmission(point, normalize(toSun));
  for (int index = 0; index < MAX_OCCLUDERS; index++) {
    if (index >= uOccluderCount) {
      break;
    }
    vec3 toOccluder = uOccluders[index].xyz - point;
    float occluderAngularRadius = asin(min(1.0, uOccluders[index].w / length(toOccluder)));
    visible *= 1.0 - hiddenFractionOfSun(sunAngularRadius, occluderAngularRadius, angleBetween(toSun, toOccluder));
  }
  return visible;
}
