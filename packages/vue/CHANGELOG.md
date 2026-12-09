# @canvascraft/vue

## 0.3.0

### Minor Changes

- 3486126: <Sketch> emits error, and useSketch's error ref now also holds failed exports and recordings, from hotkeys and from controls like the toolbar.

### Patch Changes

- Updated dependencies [3486126]
  - @canvascraft/core@0.7.0

## 0.2.2

### Patch Changes

- Updated dependencies [5fedc6f]
  - @canvascraft/core@0.6.0

## 0.2.1

### Patch Changes

- Updated dependencies [56ec6b8]
  - @canvascraft/core@0.5.0

## 0.2.0

### Minor Changes

- e603100: - Typed params: `param.*` builders, `defineSketch({ settings, params, sketch })`, `createSketch(canvas, definition)`,
  `props.params` and `manager.params` (get, set, reset, subscribe, toJSON, fromJSON). Params marked `reload` run setup
  again.
  - Exports save params (`.json` sidecar, `params.json` in recordings); turn off with `exportParams: false`.
  - Settings require `context` when the sketch's context type isn't 2D.
  - Vue: `<Sketch>` and `useSketch` accept a definition; controls get reactive `params` and `setParams`. New types
    `SketchControlsApi` and `SketchInput`.
  - TSDoc on every export.

### Patch Changes

- Updated dependencies [e603100]
  - @canvascraft/core@0.4.0

## 0.1.2

### Patch Changes

- c718325: - **Breaking:** `props.render()` is renamed to `props.requestRender()` (no alias).
  - **Breaking:** `manager.update()` now merges partial settings; pass `{ replace: true }` to replace them all.
  - The `hotkeys` setting also takes a map to change or turn off single shortcuts, e.g.
    `{ togglePlay: "p", record: false }`.
  - `record()` streams frames into the zip, so recordings use about a third of the memory.
  - Internally, `createSketch` is split into small modules (renderer, viewport, loop, exporter, hotkeys).
  - Rewritten READMEs.
- Updated dependencies [c718325]
  - @canvascraft/core@0.3.0

## 0.1.1

### Patch Changes

- 1f14879: Fix sketch or settings changes being ignored while a sketch is loading
- Updated dependencies [341402e]
- Updated dependencies [1f14879]
  - @canvascraft/core@0.2.0
