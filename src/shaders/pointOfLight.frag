// Soft round point sprite, shared by the star catalogue and the asteroid belt.
#include <common>
#include <logdepthbuf_pars_fragment>

varying vec3 vColor;
varying float vAlpha;

void main() {
  #include <logdepthbuf_fragment>
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float alpha = exp(-radius * radius * 6.0) * vAlpha;
  if (alpha < 0.003) {
    discard;
  }
  gl_FragColor = vec4(vColor, alpha);
  #include <colorspace_fragment>
}
