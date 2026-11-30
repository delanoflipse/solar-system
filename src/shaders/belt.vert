#include <common>
#include <logdepthbuf_pars_vertex>

attribute float aAbsMag;
uniform float uFaintestMag, uShowAll, uAU, uPixelRatio;
varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 worldPos = (modelMatrix * vec4(position, 1.0)).xyz; // the Sun sits at the origin
  vec3 toCam = cameraPosition - worldPos;
  // Apparent magnitude, as astro/photometry.ts.
  float lit = max((1.0 + dot(-normalize(worldPos), normalize(toCam))) / 2.0, 1e-4);
  float mag = aAbsMag + 5.0 * log(length(worldPos) / uAU * length(toCam) / uAU) / LN10 - 2.5 * log(lit) / LN10;
  float excess = uFaintestMag - mag;
  // Map dots: beyond ~55 AU the belt's dots start to overlap on screen, so fade each one gently with distance
  // (never below 35%) so the belt neither piles up into a bright ring nor vanishes.
  float spread = clamp(55.0 * uAU / length(toCam), 0.35, 1.0);
  vAlpha = max(clamp(excess / 1.5, 0.0, 1.0), 0.35 * spread * uShowAll);
  vColor = vec3(0.692, 0.604, 0.477); // linear for sRGB #d9ccb8
  gl_PointSize = (2.0 + 1.2 * clamp(excess, 0.0, 8.0)) * uPixelRatio;
  gl_Position = vAlpha > 0.0 ? projectionMatrix * viewMatrix * vec4(worldPos, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}
