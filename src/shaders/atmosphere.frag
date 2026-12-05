// Single scattering along the view ray through a planet's atmosphere: Rayleigh scattering by the gas and a haze of
// larger particles that scatters mostly forwards. Sunlight is dimmed (and reddened) on its way to each point, so the
// limb glows blue by day and turns into a red ring when the Sun is behind the planet.
// Lengths are scene units, measured from the planet's centre.
#include <common>
#include <logdepthbuf_pars_fragment>
#define VIEW_STEPS 16
#define SUN_STEPS 6
uniform vec3 uCameraOffset; // the camera, relative to the planet's centre
uniform vec3 uTowardsSun;
uniform float uSunIrradiance;
uniform float uPlanetRadius, uTopRadius;
uniform vec3 uRayleigh; // scattering per unit length at the base, per colour channel
uniform float uRayleighHeight;
uniform vec3 uHazeScattering, uHazeExtinction;
uniform float uHazeHeight, uHazeAsymmetry;
varying vec3 vOffset;

vec2 densitiesAt(vec3 point) {
  float altitude = max(length(point) - uPlanetRadius, 0.0);
  return exp(-altitude / vec2(uRayleighHeight, uHazeHeight));
}

vec3 extinctionFor(vec2 densities) {
  return uRayleigh * densities.x + uHazeExtinction * densities.y;
}

// Optical depth from a point out to space towards the Sun; very large if the planet is in the way.
vec3 opticalDepthToSun(vec3 point) {
  float along = dot(point, uTowardsSun);
  float closestSquared = dot(point, point) - along * along;
  if (along < 0.0 && closestSquared < uPlanetRadius * uPlanetRadius) {
    return vec3(1e4);
  }
  float toTop = -along + sqrt(max(along * along - dot(point, point) + uTopRadius * uTopRadius, 0.0));
  float stepLength = toTop / float(SUN_STEPS);
  vec3 depth = vec3(0.0);
  for (int index = 0; index < SUN_STEPS; index++) {
    depth += extinctionFor(densitiesAt(point + uTowardsSun * (float(index) + 0.5) * stepLength)) * stepLength;
  }
  return depth;
}

float rayleighPhase(float cosine) {
  return 3.0 / (16.0 * PI) * (1.0 + cosine * cosine);
}

float hazePhase(float cosine) { // Henyey–Greenstein
  float asymmetrySquared = uHazeAsymmetry * uHazeAsymmetry;
  return (1.0 - asymmetrySquared) / (4.0 * PI * pow(1.0 + asymmetrySquared - 2.0 * uHazeAsymmetry * cosine, 1.5));
}

void main() {
  #include <logdepthbuf_fragment>
  // Start where the ray enters the shell (this fragment), so the numbers stay small however far the camera is.
  vec3 entry = normalize(vOffset) * uTopRadius;
  vec3 direction = normalize(vOffset - uCameraOffset);
  float along = dot(entry, direction);
  float pathLength = -2.0 * along; // to where the ray leaves the shell again
  float toSurfaceSquared = along * along - uTopRadius * uTopRadius + uPlanetRadius * uPlanetRadius;
  if (toSurfaceSquared > 0.0 && -along - sqrt(toSurfaceSquared) > 0.0) {
    pathLength = -along - sqrt(toSurfaceSquared); // stops at the ground
  }

  float cosine = dot(direction, uTowardsSun);
  vec2 phases = vec2(rayleighPhase(cosine), hazePhase(cosine));
  float stepLength = pathLength / float(VIEW_STEPS);
  vec3 depth = vec3(0.0);
  vec3 light = vec3(0.0);
  for (int index = 0; index < VIEW_STEPS; index++) {
    vec3 point = entry + direction * (float(index) + 0.5) * stepLength;
    vec2 densities = densitiesAt(point);
    vec3 stepDepth = extinctionFor(densities) * stepLength;
    vec3 scattering = uRayleigh * densities.x * phases.x + uHazeScattering * densities.y * phases.y;
    light += exp(-(depth + stepDepth * 0.5) - opticalDepthToSun(point)) * scattering * stepLength;
    depth += stepDepth;
  }

  // Premultiplied: adds the scattered light and dims whatever lies behind by the (mean) transmittance.
  vec3 transmittance = exp(-depth);
  gl_FragColor = vec4(light * uSunIrradiance, 1.0 - (transmittance.r + transmittance.g + transmittance.b) / 3.0);
  #include <colorspace_fragment>
}
