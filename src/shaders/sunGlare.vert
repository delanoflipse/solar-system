uniform mat4 uProjInv;
varying vec3 vRay;

void main() {
  vRay = (uProjInv * vec4(position.xy, 1.0, 1.0)).xyz;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
