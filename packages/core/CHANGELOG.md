# @canvascraft/core

## 0.15.0

### Minor Changes

- Record animations as MP4 videos, with the sketch's audio track as sound:

  - `record()` and ⌘/Ctrl+Shift+E now save an H.264 MP4 instead of a zip of frames. For the zip, set
    `recordFormat: "zip"`. That includes recording numbered SVGs.
  - Browsers that can't make the MP4 still save the zip and say why. With `recordFormat: "mp4"` set, `record()` rejects
    instead.
  - `manager.onWarning` calls you when a recording works but comes out different from what was asked for.

## 0.14.2

### Patch Changes

- Fix sketches with an async setup still running after destroy(): a setup that finishes late is now unloaded instead of
  rendered

## 0.14.1

### Patch Changes

- A sketch with `loop: false` now stays on its last frame when it ends, so `frame` no longer goes one past `totalFrames`
  (the panel showed 361 / 360).

## 0.14.0

### Minor Changes

- Audio support. `settings.audio` takes a URL, a `File` or `Blob`, or `"microphone"`:

  - A track plays along with the sketch and follows play, pause, seek and looping. While it plays, the sketch takes its
    time from the audio clock, so picture and sound stay in sync, with the output latency taken into account. Without a
    `duration`, the track's length becomes the duration.
  - `props.audio` gives `level`, `bass`, `mid`, `treble` (0 to 1), `spectrum`, `waveform`, `state` and `duration`. For
    tracks the values come from the decoded file at the current `time`, so they are the same on every run and also work
    while paused, after a seek and in recordings.
  - Browsers keep sound off until the first click or key press. Until then `audio.state` is `"blocked"`, and the sound
    comes in, in sync, on the next click or key press.
  - `"microphone"` measures live input without playing it back. `record()` with the microphone throws.
  - `manager.audio` has `volume`, `muted` and `setSource(source)`.

  The guide has a new Audio page.

## 0.13.0

### Minor Changes

- SVG export draws much more of the canvas:

  - `roundRect` with per-corner and elliptical radii.
  - `fill(path)`, `stroke(path)` and `clip(path)` with a `Path2D` made inside `render`, including `addPath` with a
    transform. A `Path2D` made in setup or from an SVG string is reported in the `SvgExportError`.
  - `clip()`, as SVG clip paths.
  - Shadows (`shadowBlur`, `shadowColor`, `shadowOffsetX`, `shadowOffsetY`), as SVG filters.
  - `filter` with `blur`, `brightness`, `contrast`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia`
    and `drop-shadow`.
  - The 15 blend modes of `globalCompositeOperation`, like `multiply` and `screen`, as `mix-blend-mode`.

  The SVG also keeps the sketch's params inside its `<metadata>`, next to the usual `.json` sidecar (`exportParams: false`
  turns both off). The export guide lists what SVG can and can't hold, and the print guide explains what pen plotters
  ignore.

## 0.12.0

### Minor Changes

- New helpers for shapes, text and noise:

  - `geometry.polygon`, `geometry.star` and `geometry.circle` build shapes as paths, and
    `geometry.tracePath(context, path, closed)`
    draws any path on the canvas.
  - `geometry.segmentIntersection` finds where two segments cross, and `geometry.closestPointOnSegment` the nearest point
    on a segment.
  - `textToPoints(text, options)` fills text with points on an even grid, placed like `fillText`.
  - `fbm2D` and `fbm3D` (on `createRandom()` and `createNoise()`) give fractal noise, with `octaves`, `gain`,
    `lacunarity`, `frequency` and `amplitude` options.
  - `curl2D(x, y, z)` gives swirling curl noise directions for flow fields.

  The Shapes and paths guide has a new Text section, and Randomness and noise has Fractal noise and Curl noise sections.

## 0.11.0

### Minor Changes

- Fewer anti-aliasing seams between shapes that share an edge. The new `supersample` setting draws 2D frames at a higher
  resolution and scales them down, for the preview and image exports (not SVG). The new `snapToPixel(value, scale)` helper
  rounds a coordinate to a whole real pixel, so straight edges leave no seam. The Sketches guide has a new "Seams between
  shapes" section.

## 0.10.0

### Minor Changes

- 55f181e: New helpers for neighbours, vectors and curves:

  - `createSpatialHash(size)` and `createQuadtree(box)` find the items near a point fast, and the quadtree also finds the
    single nearest one.
  - `vec2` gets `div`, `setLength`, `limit`, `lengthSq` and `distanceSq`.
  - `lerpAngle(a, b, t)` interpolates angles the short way round.
  - `geometry` gets `bezierPoint` and `bezierTangent` for cubic Béziers, and `curvePoint` and `curveTangent` for one span
    of the Catmull–Rom curve `catmullRom` draws.

  The docs have a new Maths group: the Helpers page is split into Numbers and easing, Vectors and curves (with a Curves
  demo) and Shapes and paths, plus a new Finding neighbours page. Colour moves to its own page.

### Patch Changes

- Hotkeys keep working after you use a slider, checkbox, colour picker or select. Only text fields still block them, so
  ⌘/Ctrl+Z after a slider drag undoes instead of reaching the browser. A focused button or checkbox keeps its own plain
  keys, so space presses the button instead of toggling playback.

## 0.9.2

### Patch Changes

- Releases are now published from GitHub Actions with npm provenance, so npm shows which commit and workflow built each version.

## 0.9.1

### Patch Changes

- The README links the new Triangles and cells guide.

## 0.9.0

### Minor Changes

- New point helpers: `delaunay(points)` joins points into triangles (with `edges`, `hull` and `neighbors(i)`),
  `voronoi(points, box)` splits a box into one cell per point, and `relax(points, box, iterations)` evens points out by
  moving each to the centre of its cell.

## 0.8.0

### Minor Changes

- Keep, undo and save params, and set export options per call.

  - Params survive a reload: values are kept in `sessionStorage` per sketch `name`, and a changed default in the code
    wins. `persistParams: false` turns it off.
  - `manager.history` undoes and redoes param changes (`undo`, `redo`, `canUndo`, `canRedo`), groups changes into one step
    with `begin` / `end`, and keeps a saved copy in `localStorage` with `save` / `revert`.
  - `exportFrame()` and `record()` take `encoding`, `encodingQuality` and `exportPixelRatio` for one export, and
    `record()` also takes `recordFormat`.
  - `resolveHotkeys` and the `ParamHistory`, `ExportOverrides` and `ExportFrameOptions` types are exported.

  **Breaking:** hotkeys moved. Export frame is now ⌘/Ctrl+E (was ⌘/Ctrl+S) and record is ⌘/Ctrl+Shift+E (was
  ⌘/Ctrl+Shift+S). For sketches with params, ⌘/Ctrl+S saves, ⌘/Ctrl+Z undoes, ⌘/Ctrl+Shift+Z redoes and ⌘/Ctrl+Alt+Z
  reverts to the saved values. `HotkeyAction` gains `saveState`, `undo`, `redo` and `revert`, so any of them can be
  changed or turned off with `hotkeys`.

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
