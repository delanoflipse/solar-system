#include <common>
#include <logdepthbuf_pars_fragment>

uniform sampler2D uPanorama;
uniform mat3 uSceneToGalactic;
uniform float uGain;
varying vec3 vDir;

void main() {
  #include <logdepthbuf_fragment>
  vec3 gal = uSceneToGalactic * normalize(vDir);
  float longitude = atan(gal.y, gal.x), latitude = asin(clamp(gal.z, -1.0, 1.0));
  // Panorama: galactic centre in the middle, longitude increasing to the left, south up (verified on the Magellanic Clouds).
  vec2 uv = vec2(0.5 - longitude / (2.0 * PI), 0.5 - latitude / PI);
  // Derivatives come from whichever copy of uv has no l = ±180° jump, so mip selection doesn't blur a seam line there.
  vec2 uv2 = vec2(fract(uv.x + 0.5), uv.y);
  vec2 dx = dFdx(uv), dy = dFdy(uv), dx2 = dFdx(uv2), dy2 = dFdy(uv2);
  if (abs(dx2.x) + abs(dy2.x) < abs(dx.x) + abs(dy.x)) {
    dx = dx2;
    dy = dy2;
  }
  gl_FragColor = vec4(textureGrad(uPanorama, uv, dx, dy).rgb * uGain, 1.0);
  #include <colorspace_fragment>
}
