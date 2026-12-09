# @canvascraft/core

## 0.7.0

### Minor Changes

- 3486126: Save frames as SVG: encoding: "image/svg+xml" records the normal canvas calls (paths, transforms, styles, gradients, text) into an SVG at the sketch's real size, ready for pen plotters. Recording saves a zip of SVGs. Calls SVG can't hold make the export reject with an SvgExportError listing them, and hotkey export errors go to the new manager.onError.

## 0.6.0

### Minor Changes

- 5fedc6f: Record animations as GIFs: recordFormat: "gif" saves one looping GIF instead of a zip of frames. One 256-colour palette is shared by the whole loop, and sketches above 50 fps are recorded at 50 fps.

## 0.5.0

### Minor Changes

- 56ec6b8: Add `props.pointer`: where the mouse, pen or finger is over the canvas, in sketch units, with `x`, `y`, `inside` and `down`. A still sketch whose render reads it redraws when the pointer moves.

## 0.4.2

### Patch Changes

- ad5a738: Export the Point type that the geometry helpers return.

## 0.4.1

### Patch Changes

- f4ab523: Fix seams in `noise3D` (falloff 0.6 → 0.5). 3D noise values change for the same seed.

## 0.4.0

### Minor Changes

- e603100: - Typed params: `param.*` builders, `defineSketch({ settings, params, sketch })`, `createSketch(canvas, definition)`,
  `props.params` and `manager.params` (get, set, reset, subscribe, toJSON, fromJSON). Params marked `reload` run setup
  again.
  - Exports save params (`.json` sidecar, `params.json` in recordings); turn off with `exportParams: false`.
  - Settings require `context` when the sketch's context type isn't 2D.
  - Vue: `<Sketch>` and `useSketch` accept a definition; controls get reactive `params` and `setParams`. New types
    `SketchControlsApi` and `SketchInput`.
  - TSDoc on every export.

## 0.3.0

### Minor Changes

- c718325: - **Breaking:** `props.render()` is renamed to `props.requestRender()` (no alias).
  - **Breaking:** `manager.update()` now merges partial settings; pass `{ replace: true }` to replace them all.
  - The `hotkeys` setting also takes a map to change or turn off single shortcuts, e.g.
    `{ togglePlay: "p", record: false }`.
  - `record()` streams frames into the zip, so recordings use about a third of the memory.
  - Internally, `createSketch` is split into small modules (renderer, viewport, loop, exporter, hotkeys).
  - Rewritten READMEs.

## 0.2.1

### Patch Changes

- b0ffa4f: Export the color namespace, its types and randomSeed, which were missing from 0.2.0

## 0.2.0

### Minor Changes

- 341402e: Add utilities. Existing random seeds produce the same results as before.

  - Math: `mod`, `wrap`, `linspace`, `lerpArray`, `dampArray` and `lerpFrames`, with TSDoc on every math function
  - Easing: in, out and in-out for quad, cubic, quart, quint, sine, expo, circ and back, plus an `Easing` type
  - Random: `noise1D`, `noise4D`, `loopNoise` (also on `createNoise`), `weighted`, `pickWeighted`, `onSphere`,
    `insideSphere`, `fork(name)` and `randomSeed()`
  - `vec2` helpers for 2D tuples, `grid()` for UV grids and `poissonDisk()` for evenly scattered points
  - `color` utilities: parsing, OKLCH and HSL conversions, perceptual mixing, gradients, palettes, blending and WCAG
    contrast
  - `geometry` utilities: bounds, area, point-in-polygon, cleanup, box and circle clipping, hatching (with holes),
    Chaikin
    and Catmull-Rom smoothing, resampling

### Patch Changes

- 1f14879: Random and Noise methods can be passed around on their own (createNoise(random.value))
