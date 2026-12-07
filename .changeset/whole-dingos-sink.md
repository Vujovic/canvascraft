---
"@canvascraft/core": minor
"@canvascraft/vue": patch
---

- **Breaking:** `props.render()` is renamed to `props.requestRender()` (no alias).
- **Breaking:** `manager.update()` now merges partial settings; pass `{ replace: true }` to replace them all.
- The `hotkeys` setting also takes a map to change or turn off single shortcuts, e.g.
  `{ togglePlay: "p", record: false }`.
- `record()` streams frames into the zip, so recordings use about a third of the memory.
- Internally, `createSketch` is split into small modules (renderer, viewport, loop, exporter, hotkeys).
- Rewritten READMEs.
