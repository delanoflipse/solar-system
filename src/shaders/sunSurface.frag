// The photosphere in white light: a 5800 K glow, darker and redder towards the limb, mottled by granulation.
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uGranuleSize; // scene units
uniform float uHourPhase; // 0–1 through the current hour
varying vec3 vSurface;
varying vec3 vNormal;
varying vec3 vTowardsCamera;

// Linear limb-darkening law I(μ) = 1 − u(1 − μ): the limb is darker, and redder, than the centre.
const vec3 PHOTOSPHERE = vec3(1.0, 0.905, 0.827); // 5800 K blackbody, linear sRGB (#fff4ea)
const vec3 LIMB_DARKENING = vec3(0.5, 0.6, 0.72); // u at ~650, 550 and 450 nm
// Measured granulation contrast is ~13% rms, but on a screen with sharp lanes that reads as a cartoon mesh; half of
// it, with soft lanes, looks like the mottling seen in white-light photographs.
const float GRANULATION_CONTRAST = 0.065;
// Until its disk is resolved the eye is adapted to the Sun's glare, not its disk, which then saturates to white: drawn
// at display brightness it would look grey inside its own glare. sunGlare.frag fades its glare over the same range.
const float UNRESOLVED_EXPOSURE = 30.0;

vec3 hash3(vec3 cell) {
  cell = vec3(dot(cell, vec3(127.1, 311.7, 74.7)), dot(cell, vec3(269.5, 183.3, 246.1)), dot(cell, vec3(113.5, 271.9, 124.6)));
  return fract(sin(cell) * 43758.5453);
}

// Cellular noise whose cells drift and re-form a few times an hour (whole cycles per hour, so the hour wraps smoothly).
// Returns the distances to the nearest and second-nearest cell centres.
vec2 granules(vec3 point) {
  vec3 cell = floor(point);
  vec2 nearest = vec2(8.0);
  for (int offsetX = -1; offsetX <= 1; offsetX++) {
    for (int offsetY = -1; offsetY <= 1; offsetY++) {
      for (int offsetZ = -1; offsetZ <= 1; offsetZ++) {
        vec3 neighbour = cell + vec3(offsetX, offsetY, offsetZ);
        vec3 random = hash3(neighbour);
        float cyclesPerHour = 3.0 + floor(random.x * 4.0); // granules live ~10–20 min
        vec3 drift = 0.3 * sin(2.0 * PI * (uHourPhase * cyclesPerHour + random));
        float distanceToCentre = length(neighbour + 0.5 + 0.4 * (random - 0.5) + drift - point);
        nearest = distanceToCentre < nearest.x ? vec2(distanceToCentre, nearest.x) : vec2(nearest.x, min(nearest.y, distanceToCentre));
      }
    }
  }
  return nearest;
}

void main() {
  #include <logdepthbuf_fragment>
  float facing = clamp(dot(normalize(vNormal), normalize(vTowardsCamera)), 0.0, 1.0);
  vec3 limb = 1.0 - LIMB_DARKENING * (1.0 - facing);

  vec3 point = vSurface / uGranuleSize;
  vec2 distances = granules(point);
  // Hot gas wells up bright in each granule's centre and sinks, cooler and darker, in the lanes between.
  float interior = smoothstep(0.0, 1.0, distances.y - distances.x) * (1.2 - 0.4 * distances.x);
  float resolved = 1.0 - smoothstep(0.3, 0.8, length(fwidth(point))); // fade out once granules shrink below a pixel
  float granulation = 1.0 + resolved * GRANULATION_CONTRAST * 2.0 * (interior - 0.6);

  float sunRadiusDeg = degrees(asin(min(1.0, length(vSurface) / length(cameraPosition)))); // the Sun sits at the origin
  float exposure = mix(UNRESOLVED_EXPOSURE, 1.0, smoothstep(SUN_RESOLVED_FROM_DEG, SUN_RESOLVED_TO_DEG, sunRadiusDeg));
  gl_FragColor = vec4(min(PHOTOSPHERE * limb * granulation * exposure, vec3(1.0)), 1.0);
  #include <colorspace_fragment>
}
