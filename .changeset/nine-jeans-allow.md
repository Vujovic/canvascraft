---
"@canvascraft/core": minor
---

Add utilities. Existing random seeds produce the same results as before.

- Math: `mod`, `wrap`, `linspace`, `lerpArray`, `dampArray` and `lerpFrames`, with TSDoc on every math function
- Easing: in, out and in-out for quad, cubic, quart, quint, sine, expo, circ and back, plus an `Easing` type
- Random: `noise1D`, `noise4D`, `loopNoise` (also on `createNoise`), `weighted`, `pickWeighted`, `onSphere`,
  `insideSphere`, `fork(name)` and `randomSeed()`
- `vec2` helpers for 2D tuples, `grid()` for UV grids and `poissonDisk()` for evenly scattered points
- `color` utilities: parsing, OKLCH and HSL conversions, perceptual mixing, gradients, palettes, blending and WCAG
  contrast
- `geometry` utilities: bounds, area, point-in-polygon, cleanup, box and circle clipping, hatching (with holes), Chaikin
  and Catmull-Rom smoothing, resampling`
