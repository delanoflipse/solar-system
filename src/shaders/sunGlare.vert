uniform mat4 uInverseProjection;
varying vec3 vRay;

void main() {
  vRay = (uInverseProjection * vec4(position.xy, 1.0, 1.0)).xyz;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
