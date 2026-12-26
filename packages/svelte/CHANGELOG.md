# @canvascraft/svelte

## 0.1.0

### Minor Changes

- New package: Svelte 5 bindings. `<Sketch>` runs a sketch and reloads it when you pass a new one, `panel` adds the params
  panel, `<SketchPanel>` gives you the panel with its own options, and `useSketch` drives a canvas you render yourself.
  Sketches are only created in the browser, so it works in SvelteKit pages that render on the server.
