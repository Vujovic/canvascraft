# @canvascraft/core

Creative coding in TypeScript. Write a sketch, and canvascraft sizes the canvas, runs the animation loop, and saves
frames and seamless loops. Seeded randomness, noise and dependency-free helpers come built in. Plain TypeScript, so it
works in any page or framework.

**[Documentation](https://canvascraft.njegos.dev)** · **[Examples](https://canvascraft.njegos.dev/examples/)** ·
**[API reference](https://canvascraft.njegos.dev/api/)**

```sh
pnpm add @canvascraft/core
```

## Quick start

```ts
import { createRandom, createSketch, defineSketch } from "@canvascraft/core"

const circles = defineSketch({
  settings: { background: "#f4efe6" },
  sketch: () => {
    return ({ context, width, height }) => {
      const random = createRandom("hello") // the same seed draws the same circles

      for (let i = 0; i < 40; i++) {
        context.fillStyle = random.pick(["#e63946", "#f4a261", "#2a9d8f", "#264653"])
        context.beginPath()
        context.arc(random.range(0, width), random.range(0, height), random.range(10, 40), 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})

await createSketch(document.querySelector("canvas")!, circles)
```

The canvas fills its parent element and stays sharp on any screen. Press ⌘/Ctrl+E on it to export a PNG.

## Guides

| Topic                                                                   | What it covers                                                      |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [Sketches](https://canvascraft.njegos.dev/guide/sketches)               | Setup and render, props, size and hooks                             |
| [Animation](https://canvascraft.njegos.dev/guide/animation)             | `time`, `playhead`, loops, easing and frame rate                    |
| [Randomness and noise](https://canvascraft.njegos.dev/guide/randomness) | Seeds, random values, noise, `loopNoise` and forks                  |
| [Params](https://canvascraft.njegos.dev/guide/params)                   | Typed, checked values to tweak, and changing them live              |
| [Export and recording](https://canvascraft.njegos.dev/guide/export)     | Saving frames, recording loops, hotkeys and turning them into video |
| [Helpers](https://canvascraft.njegos.dev/guide/helpers)                 | Maths, easing, sampling, vectors, OKLCH colour and geometry         |
| [Triangles and cells](https://canvascraft.njegos.dev/guide/meshes)      | Delaunay triangles, Voronoi cells and evening out points            |
| [Print and units](https://canvascraft.njegos.dev/guide/print)           | Paper sizes, real units, resolution and bleed                       |
| [WebGL](https://canvascraft.njegos.dev/guide/webgl)                     | `webgl` and `webgl2` contexts and shaders                           |

For Vue, see [`@canvascraft/vue`](https://www.npmjs.com/package/@canvascraft/vue).

## License

MIT
