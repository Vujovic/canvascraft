# canvascraft

Creative coding in TypeScript, in the spirit of [canvas-sketch](https://github.com/mattdesl/canvas-sketch):
you write a sketch, and canvascraft handles sizing (including print sizes in cm, mm and inches), the animation loop,
high-resolution PNG export and frame-perfect loop recording.

| Package                                |                                                                  |                                                                                                           |
|----------------------------------------|------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------|
| [`@canvascraft/core`](./packages/core) | Framework-agnostic engine, seeded random and noise, math helpers | [![npm](https://img.shields.io/npm/v/@canvascraft/core)](https://www.npmjs.com/package/@canvascraft/core) |
| [`@canvascraft/vue`](./packages/vue)   | `<Sketch>`, `<SketchControls>` and `useSketch` for Vue 3.5+      | [![npm](https://img.shields.io/npm/v/@canvascraft/vue)](https://www.npmjs.com/package/@canvascraft/vue)   |

## At a glance

```ts
import {createRandom, defineSketch} from "@canvascraft/core"

export default defineSketch(
    {dimensions: "A4", units: "cm", pixelsPerInch: 300, animate: true, duration: 4, fps: 30, background: "#f4efe6"},
    () => {
        const random = createRandom("seed") // same seed, same piece
        return ({context, width, height, playhead}) => {
        }
    },
)
```

- **Print-ready:** paper presets, physical units, bleed, and a preview that scales to fit while exports render at full
  resolution
- **Animation:** time-based loop with `fps`, `duration` and `playhead` for seamless loops
- **Export:** ⌘/Ctrl+S for a PNG, ⌘/Ctrl+Shift+S records every frame of the loop to a zip
- **Typed:** `context: 'webgl2'` gives you a `WebGL2RenderingContext`, and 2D sketches get a 2D context
- **Deterministic:** seeded random, simplex noise and frames derived from time, so exports match the screen
- **Vue:** reactive settings, sketches that redraw when the refs they read change, and HMR that keeps the animation
  running

See each package's README for the full API.

## License

MIT
