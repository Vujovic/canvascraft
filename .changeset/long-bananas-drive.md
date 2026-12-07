---
"@canvascraft/core": minor
"@canvascraft/vue": minor
---

- Typed params: `param.*` builders, `defineSketch({ settings, params, sketch })`, `createSketch(canvas, definition)`,
  `props.params` and `manager.params` (get, set, reset, subscribe, toJSON, fromJSON). Params marked `reload` run setup
  again.
- Exports save params (`.json` sidecar, `params.json` in recordings); turn off with `exportParams: false`.
- Settings require `context` when the sketch's context type isn't 2D.
- Vue: `<Sketch>` and `useSketch` accept a definition; controls get reactive `params` and `setParams`. New types
  `SketchControlsApi` and `SketchInput`.
- TSDoc on every export.