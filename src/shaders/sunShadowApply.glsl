#include <lights_fragment_end>
float sunlight = sunlightAt(-vViewPosition);
reflectedLight.directDiffuse *= sunlight;
reflectedLight.directSpecular *= sunlight;
