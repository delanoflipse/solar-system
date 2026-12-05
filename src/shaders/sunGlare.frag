uniform vec3 uSunInView;
uniform float uSunRadiusDeg, uFlux, uHaloDeg, uDepth, uCoronaGain, uCoronaDeg;
varying vec3 vRay;
// The Sun is a sphere of flat facets whose outline sits up to ~0.5% inside the true limb; the glare starts a little
// inside so no black slivers show between them.
const float FACET_MARGIN = 0.01; // of the Sun's radius

// K-corona brightness relative to the centre of the disk, at `radii` solar radii from the centre (Baumbach 1937).
float coronaBrightness(float radii) {
  return 1e-6 * (0.0532 / pow(radii, 2.5) + 1.425 / pow(radii, 7.0) + 2.565 / pow(radii, 17.0));
}

void main() {
  gl_FragDepth = uDepth;
  // angle (degrees) from the edge of the solar disk; over the disk itself the photosphere is drawn instead
  float degFromLimb = degrees(acos(clamp(dot(normalize(vRay), normalize(uSunInView)), -1.0, 1.0))) - uSunRadiusDeg;
  if (degFromLimb < -FACET_MARGIN * uSunRadiusDeg || degFromLimb > max(uHaloDeg, uCoronaDeg)) {
    discard;
  }
  degFromLimb = max(degFromLimb, 0.0);
  // Once the disk is resolved the eye adapts to it and its glare fades away; the PSF's core is just the disk itself.
  float resolved = smoothstep(SUN_RESOLVED_FROM_DEG, SUN_RESOLVED_TO_DEG, uSunRadiusDeg);
  // Point-spread function terms (Spencer et al. 1995).
  float core = (1.0 - resolved) * 2.61e6 * exp(-(degFromLimb / 0.02) * (degFromLimb / 0.02));
  float halo = 20.91 / pow(degFromLimb + 0.02, 3.0);
  float scatter = 72.37 / pow(degFromLimb + 0.02, 2.0);
  float glare = uFlux * (0.384 * core + 0.478 * halo + 0.138 * scatter) * (1.0 - smoothstep(0.7 * uHaloDeg, uHaloDeg, degFromLimb));
  glare *= 1.0 - resolved;
  float corona = uCoronaGain * coronaBrightness(1.0 + degFromLimb / uSunRadiusDeg);
  // saturating eye response
  gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * (1.0 - exp(-glare)) + vec3(0.95, 0.97, 1.0) * (1.0 - exp(-corona)), 1.0);
  #include <colorspace_fragment>
}
