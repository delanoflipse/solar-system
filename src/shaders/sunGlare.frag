uniform vec3 uSunView;
uniform float uAngR, uFlux, uMaxDeg, uDepth;
varying vec3 vRay;

void main() {
  gl_FragDepth = uDepth;
  // angle (degrees) from the edge of the solar disk
  float deg = max(degrees(acos(clamp(dot(normalize(vRay), normalize(uSunView)), -1.0, 1.0))) - uAngR, 0.0);
  if (deg > uMaxDeg) {
    discard;
  }
  // Point-spread function terms (Spencer et al. 1995).
  float core = 2.61e6 * exp(-(deg / 0.02) * (deg / 0.02));
  float halo = 20.91 / pow(deg + 0.02, 3.0);
  float scatter = 72.37 / pow(deg + 0.02, 2.0);
  float intensity = uFlux * (0.384 * core + 0.478 * halo + 0.138 * scatter) * (1.0 - smoothstep(0.7 * uMaxDeg, uMaxDeg, deg));
  gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * (1.0 - exp(-intensity)), 1.0); // saturating eye response
  #include <colorspace_fragment>
}
