# Solar System

True-scale solar system in Three.js + TypeScript.

*Note: most of this project is AI-generated*

## Setup

```sh
corepack enable   # once; provides the pinned Yarn
yarn install
```

## Development

```sh
yarn dev          # start the app
yarn test         # astronomy maths
yarn format       # oxfmt
yarn lint         # oxlint (GLSL and shell scripts follow the same rules by hand)
```

## Solar System Visualisation

- **Scale:** real sizes and distances; 1 scene unit = 1000 km, with a logarithmic depth buffer.
- **Orbits:** planets and Pluto from JPL's Keplerian elements (valid 1800–2050); 20 major moons on circular orbits.
- **Asteroids:** the 10 largest as lumpy rocks on real JPL orbits, plus ~8,900 more as points of light.
- **Sky:** an 8k Milky Way panorama, optionally with ~15,600 real stars from the HYG catalogue.
- **Lighting as the eye sees it:** human-eye Sun glare, every body as a point of light at its real magnitude, and eye adaptation that hides faint stars near bright objects.
- **Earth:** ocean sunglint, normal map, city lights and clouds.
- **Galactic motion:** trails of the Sun and planets as they orbit the Milky Way's centre.
- **Controls:** click a label or use _Find / focus_ to fly to a body; toggle overview (orbits, labels) or realistic view; keep the ecliptic or galactic plane level; run time up to 1 year/s (Space pauses).

## Contributing

Code layout and conventions are in [AGENTS.md](AGENTS.md).

## Credits

- Textures (in `public/textures`; `scripts/fetch-textures.sh` lists each source URL): [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0; the Ceres map is their artistic version), moon maps from [NASA 3D Resources](https://science.nasa.gov/3d-resources/) (public domain), Earth specular/normal maps from the [three.js examples](https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets) (MIT).
- Planet orbits: E.M. Standish, JPL, "Keplerian Elements for Approximate Positions of the Major Planets".
- Stars: [HYG Database](https://github.com/astronexus/HYG-Database) v4.0 by David Nash (CC BY-SA 4.0); `public/stars.json` is derived from it and shares that licence.
- Glare model: Spencer, Shirley, Zimmerman & Greenberg (1995), "Physically-Based Glare Effects for Digital Images".
- Asteroid orbits: [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html), epoch 2026-06-29.
