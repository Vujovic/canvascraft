# @canvascraft/vue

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
