#include <common>
#include <logdepthbuf_pars_vertex>

attribute float aMag;
uniform float uFaintestMag, uPixelRatio;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float excess = uFaintestMag - aMag; // magnitudes brighter than what the eye can currently see
  vAlpha = clamp(excess / 2.0, 0.0, 1.0);
  vColor = color;
  gl_PointSize = (3.0 + clamp(excess, 0.0, 7.0)) * uPixelRatio;
  gl_Position = vAlpha > 0.0 ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
  #include <logdepthbuf_vertex>
}
