#include <emissivemap_fragment>
// city lights only on the night side (the Sun sits at the world origin)
vec3 sunDir = normalize((viewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vViewPosition);
totalEmissiveRadiance *= smoothstep(0.15, -0.15, dot(normal, sunDir));
