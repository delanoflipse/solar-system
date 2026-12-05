#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vSurface; // on the Sun, turning with it (scene units)
varying vec3 vNormal;
varying vec3 vTowardsCamera;

void main() {
  vSurface = position;
  vNormal = normalize(normalMatrix * normal);
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vTowardsCamera = -viewPosition.xyz;
  gl_Position = projectionMatrix * viewPosition;
  #include <logdepthbuf_vertex>
}
