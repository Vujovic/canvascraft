# canvascraft

Creative coding in TypeScript. You write a sketch, and canvascraft sizes the canvas, runs the animation loop, and saves
frames and seamless loops, with seeded randomness, noise and a set of helpers built in.

**[Documentation](https://canvascraft.njegos.dev)** · **[Examples](https://canvascraft.njegos.dev/examples/)** ·
**[API reference](https://canvascraft.njegos.dev/api/)**

| Package                                    |                                                                    |                                                                                                               |
| ------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| [`@canvascraft/core`](./packages/core)     | The sketch engine and helpers. Plain TypeScript, works in any page | [![npm](https://img.shields.io/npm/v/@canvascraft/core)](https://www.npmjs.com/package/@canvascraft/core)     |
| [`@canvascraft/panel`](./packages/panel)   | A live params panel in plain DOM, no framework needed              | [![npm](https://img.shields.io/npm/v/@canvascraft/panel)](https://www.npmjs.com/package/@canvascraft/panel)   |
| [`@canvascraft/vue`](./packages/vue)       | `<Sketch>`, the params panel and `useSketch` for Vue 3.5+          | [![npm](https://img.shields.io/npm/v/@canvascraft/vue)](https://www.npmjs.com/package/@canvascraft/vue)       |
| [`@canvascraft/svelte`](./packages/svelte) | `<Sketch>`, the params panel and `useSketch` for Svelte 5          | [![npm](https://img.shields.io/npm/v/@canvascraft/svelte)](https://www.npmjs.com/package/@canvascraft/svelte) |

## A whole sketch

```ts
import { color, createSketch, defineSketch } from "@canvascraft/core"

const dots = defineSketch({
  settings: { background: "#10131c", animate: true, duration: 4 },
  sketch: () => {
    return ({ context, width, height, playhead }) => {
      const radius = Math.min(width, height) * 0.3

      for (let i = 0; i < 12; i++) {
        const angle = (i / 12 + playhead) * Math.PI * 2
        const x = width / 2 + Math.cos(angle) * radius
        const y = height / 2 + Math.sin(angle) * radius
        context.fillStyle = color.toCss(color.gradient(["#34d399", "#11edf8", "#818cf8"], i / 11))
        context.beginPath()
        context.arc(x, y, radius / 8, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})

await createSketch(document.querySelector("canvas")!, dots)
```

## What you get

- **Animation:** `time` and `playhead` run at the same speed on every screen, and `playhead` goes from exactly 0 to 1
  in each loop.
- **Export:** ⌘/Ctrl+E saves a frame as PNG, JPEG, WebP or SVG, and ⌘/Ctrl+Shift+E records the loop as an MP4
  with sound, a GIF or a zip of frames.
- **Randomness:** seeded random, 1D to 4D noise, `loopNoise` for seamless loops, and forks.
- **Params:** declare each value once with its range, and get it typed and checked. Changes survive a reload and can
  be undone, and the params panel builds a control for each one, with or without a framework.
- **Helpers:** OKLCH colour, easing, geometry, vectors, sampling, Delaunay triangles and Voronoi cells, with no other
  dependencies.
- **Typed:** `context: "webgl2"` gives you a `WebGL2RenderingContext`, and every export is documented.
- **Print:** paper sizes, real units and bleed, when you need them.

## Development

```sh
pnpm install
pnpm dev          # the playground
pnpm check        # typecheck, lint, tests and formatting
pnpm --filter docs dev
```

## License

MIT
