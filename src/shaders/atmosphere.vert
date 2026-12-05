#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vOffset; // from the planet's centre, in world axes

void main() {
  vOffset = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  #include <logdepthbuf_vertex>
}
