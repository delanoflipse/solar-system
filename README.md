# Solar System

True-scale solar system in Three.js + TypeScript.

```sh
corepack enable   # once; provides the pinned Yarn
yarn install
./scripts/fetch-textures.sh   # only needed if public/textures is empty
yarn dev
yarn test         # astronomy maths
yarn format       # oxfmt
yarn lint         # oxlint (GLSL and shell scripts follow the same rules by hand)
```

- **Scale:** 1 scene unit = 1000 km. Real radii and real orbital distances; a logarithmic depth buffer handles the range.
- **Orbits:** planet positions come from JPL's approximate Keplerian elements (valid 1800–2050), solved with Kepler's equation for the simulated date. Orbit lines are drawn from the same elements.
- **Finding planets:** at true scale planets are sub-pixel, so each body has a clickable label (hidden once the body is visibly large). Use _Find / focus_ or click a label to fly there; the camera then follows the body. Mouse wheel zooms smoothly.
- **Moons:** 20 major moons with real sizes, distances and periods (circular orbits; phases are not real ephemerides). Moon labels appear when you get close to their planet.
- **Asteroids:** the 10 largest, on real orbits from JPL SBDB (checked against JPL Horizons). Lumpy rock shapes, except Ceres. Plus ~8,900 more (every numbered asteroid with H < 13, roughly ≥ 15 km) as points of light from `public/asteroids.json` (`scripts/build-asteroids.mjs`). Realistic mode shows only those bright enough for the eye; overview shows them all as faint dots.
- **Night sky:** a sharp 8k galactic-coordinate photo panorama (Milky Way and its stars), rotated into place. Optionally (_Stars_, off by default since the photo already shows them) ~15,600 real stars from the HYG catalogue (magnitude ≤ 7) with true positions, brightness and B–V colours, on the same magnitude scale as the planets.
- **Lighting as the eye sees it:** Sun glare uses the human-eye point-spread function from Spencer et al. 1995, scaled by the Sun's flux at your distance. Every body is also a point of light whose brightness follows its real apparent magnitude (size, albedo, distance, phase). A smoothed eye adaptation dims the background stars and hides faint points when the Sun or a large sunlit surface is in view (realistic mode only; overview keeps the sky dark-adapted). _Stars_ and _Milky Way_ toggle each separately.
- **Pluto & Charon:** Pluto on JPL's elements, Charon as its moon.
- **Earth:** physically based ocean sunglint (Fresnel, wave-rough oceans, matte land), normal map, night-side city lights, cloud layer.
- **Galactic motion:** _Galactic trail_ draws the paths of the Sun and planets as the Sun orbits the Milky Way's centre (8.2 kpc, 233 km/s, ~49 AU per year), so the planets trace stretched helices behind it. Trails are recomputed from the orbits each frame, capped at 2048 points per body (Mercury's trail is shorter at long settings). The Sun's peculiar motion is ignored.
- **Overview / realistic:** one button toggles between the map view (orbits, labels) and what the eye would see (nothing drawn on top). Sizes are always real.
- **Time:** Space pauses/resumes; pause or run from real time up to 1 year/s; _Jump to today_ resets the date.

## Code layout

- `src/astro/` – pure astronomy maths: units and time, Kepler orbits, coordinate frames, the Sun's galactic orbit, magnitudes. Tested (`yarn test`).
- `src/data/` – bodies: sizes, orbital elements, albedos, textures.
- `src/scene/` – three.js objects: the solar system, sky, Sun glare, asteroid belt, galactic trails, points of light.
- `src/shaders/` – GLSL, imported with Vite's `?raw`.
- `src/cameraRig.ts`, `src/eye.ts`, `src/ui.ts` – camera flights, eye adaptation, controls; `src/main.ts` wires them into the frame loop.

## Credits

- Textures: [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0; the Ceres map is their artistic version), moon maps from [NASA 3D Resources](https://science.nasa.gov/3d-resources/) (public domain), Earth specular/normal maps from the [three.js examples](https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets) (MIT).
- Planet orbits: E.M. Standish, JPL, "Keplerian Elements for Approximate Positions of the Major Planets".
- Stars: [HYG Database](https://github.com/astronexus/HYG-Database) v4.0 by David Nash (CC BY-SA 4.0); `public/stars.json` is derived from it and shares that licence.
- Glare model: Spencer, Shirley, Zimmerman & Greenberg (1995), "Physically-Based Glare Effects for Digital Images".
- Asteroid orbits: [JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html), epoch 2026-06-29.
