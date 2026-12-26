# @canvascraft/vue

## 0.7.0

### Minor Changes

- `record()` and ⌘/Ctrl+Shift+E now save an MP4 instead of a zip of frames. For the zip, set `recordFormat: "zip"`.

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @canvascraft/core@0.15.0
  - @canvascraft/panel@0.4.0

## 0.6.5

### Patch Changes

- <Sketch panel> and <SketchPanel> get the new panel: drop a params .json onto the sketch to load it, separate format and
  scale pickers for Record, and a Settings section that starts folded.
- Updated dependencies
  - @canvascraft/panel@0.3.0

## 0.6.4

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @canvascraft/panel@0.2.0
  - @canvascraft/core@0.14.0

## 0.6.3

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.13.0
  - @canvascraft/panel@0.1.3

## 0.6.2

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.12.0
  - @canvascraft/panel@0.1.2

## 0.6.1

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.11.0
  - @canvascraft/panel@0.1.1

## 0.6.0

### Minor Changes

- `<SketchPanel>` is now a thin wrapper around `@canvascraft/panel`, so Vue and plain JS get the same panel. It has the
  same props, plus an `error` event that `<Sketch>` forwards to `@error`. The hotkeys moved to a keyboard button next to
  the title, and only the − button collapses the panel. The slot's controls get `manager`, the running sketch's manager,
  for plain-JS helpers.

### Patch Changes

- Updated dependencies [55f181e]
- Updated dependencies
- Updated dependencies
  - @canvascraft/core@0.10.0
  - @canvascraft/panel@0.1.0

## 0.5.2

### Patch Changes

- Releases are now published from GitHub Actions with npm provenance, so npm shows which commit and workflow built each version.
- Updated dependencies
  - @canvascraft/core@0.9.2

## 0.5.1

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.9.0

## 0.5.0

### Minor Changes

- Breaking: the SketchControlsApi type is renamed back to SketchControls, now that the component of that name is gone.
  Change import type { SketchControlsApi } to import type { SketchControls }.

## 0.4.1

### Patch Changes

- finish the panel's new control styles

## 0.4.0

### Minor Changes

- Add a params panel.

  - `<Sketch panel>` shows a floating panel next to any slot content. It builds a control for every param kind, and has
    play and pause with a timeline, undo, redo, save, load and reset, export and record with format and scale pickers, a
    theme and accent picker, and a list of the hotkeys. It starts collapsed to a small + button.
  - `<SketchPanel :controls>` is the same panel for the slot, with `title`, `theme` and `collapsed` props. Its colours
    follow the page's light or dark mode and can be changed with `--cc-panel-*` custom properties.
  - The controls from the slot and `useSketch` gain `schema`, `history`, `resetParams()`, and `state.hotkeys`,
    `state.encoding`, `state.exportPixelRatio` and `state.recordFormat`.
  - Params restored after a reload are no longer overwritten with the defaults when the sketch first loads.

  **Breaking:** `<SketchControls>` is removed. Use `<Sketch panel>`, or build your own controls from the slot.

### Patch Changes

- Updated dependencies
  - @canvascraft/core@0.8.0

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
