# AGENTS.md

True-scale solar system: Three.js + TypeScript + Vite.

## Commands

- Yarn 4 (via corepack), not npm: `yarn dev` · `yarn test` · `yarn format` · `yarn tsc --noEmit` · `yarn build`
- Run all of them before committing.

## Layout

- `src/astro/` pure maths, no scene objects; tested
- `src/data/` body data · `src/scene/` three.js objects · `src/shaders/` GLSL (`?raw` imports)
- `src/main.ts` only wires modules and runs the frame loop

## Code

- Descriptive names; no single-letter variables (also GLSL, loops, lambdas).
- Small files, one concern each; factories return a typed interface.
- Explicit types on exported functions; no `any`.
- DRY only when things must stay identical; otherwise keep them separate.
- Named constants, not magic numbers; units in names (`radiusKm`, `simMs`).
- Comments explain why, not what.
- Realism first: real sizes, distances and brightness; no visual exaggeration.

## Tests

- Vitest, next to the code (`*.test.ts`). Small and readable; test only what's crucial (maths, coordinates, photometry).

## Git

- Commits: `<type>(scope): description`, types `fix|feat|refactor|docs|test|chore`.
- `public/textures` is downloaded by `scripts/fetch-textures.sh`, not committed.
