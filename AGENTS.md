# AGENTS.md

A true-scale model of the solar system, built with Three.js, TypeScript and Vite.

## Commands

Use Yarn 4 (via corepack), not npm.
`yarn dev` starts the app.
Formatting is oxfmt, linting is oxlint; GLSL and shell scripts aren't covered, so follow the rules there by hand.
Before committing, make sure `yarn test`, `yarn format`, `yarn lint`, `yarn tsc --noEmit` and `yarn build` all pass.

## Layout

- `src/main.ts` main entry point: builds the world and runs the frame loop; reads like a description of the app.
- `src/stage.ts` renderer and camera plumbing · `src/view.ts` what's on screen and how big · `src/clock.ts` simulated time.
- `src/cameraRig.ts`, `src/eye.ts`, `src/ui.ts`: camera flights, eye adaptation and controls.
- `src/astro/` is purely math. No scene objects. Requires tests.
- `src/data/` has the body data
- `src/scene/` contains three.js objects
- `src/shaders/` GLSL (loaded with `?raw` imports).

## Code

- Use descriptive names. No single-letter variables, including in GLSL, loops and lambdas.
- Keep files small, one concern each. Factories return a typed interface.
- Separate the logical steps inside a function with blank lines, so each step reads as its own paragraph.
- When a function does more than one thing conceptually, split it into small, named helpers.
- Intention-revealing interfaces: methods say what they do (`moveTo(simMs)`, `setFaintestStar(magnitude)`, `flyTo(body)`), never a generic `update(a, b, c)` with positional meaning.
- Keep three.js internals (scene-graph nodes, uniforms, projection maths) inside their module; expose concepts instead (`body.position()`, `view.pixelsFor(length, distance)`).
- Always use braces for `if`, `for` and `while`, even for one statement: never `if (x) y`.
- Exported functions get explicit types. Never use `any`.
- Only DRY things up when they must stay identical; otherwise let them be separate.
- Use named constants instead of magic numbers, with units in the name (`radiusKm`, `simMs`).
- Comments explain why, not what.
- Realism comes first: real sizes, distances and brightness, with no visual exaggeration.

## Tests

Vitest, with tests next to the code (`*.test.ts`). Keep them small and readable, and only test what matters: maths, coordinates, photometry and numerical precision.

## Git

- Commit messages look like `<type>(scope): description`, where type is `fix`, `feat`, `refactor`, `docs`, `test` or `chore`.
- `public/textures` is committed; `scripts/fetch-textures.sh` records where each file came from and re-downloads missing ones.
