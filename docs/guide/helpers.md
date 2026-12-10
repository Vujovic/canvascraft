# Helpers

canvascraft comes with small helpers for the maths, colour and geometry that creative coding needs. They have no
dependencies, and your editor shows the docs and an example for each one.

This sketch uses a few of them together. `poissonDisk` scatters points evenly, noise sets each dot's size, and
`color.gradient` picks its colour:

```ts
import { color, createRandom, defineSketch, mapRange, poissonDisk } from "@canvascraft/core"

const scatter = defineSketch({
  settings: { background: "#1d2d44" },
  sketch: () => {
    const random = createRandom("scatter")
    const stops = ["#2a9d8f", "#e9c46a", "#f4a261", "#e63946"]
    let points: [number, number][] = []

    return {
      resize: ({ width, height }) => {
        points = poissonDisk({ width, height, minDistance: 16, random: random.value })
      },
      render: ({ context }) => {
        for (const [x, y] of points) {
          const t = mapRange(random.noise2D(x / 250, y / 250), -1, 1, 0, 1)
          context.fillStyle = color.toCss(color.gradient(stops, t))
          context.beginPath()
          context.arc(x, y, 1 + t * 6, 0, Math.PI * 2)
          context.fill()
        }
      },
    }
  },
})
```

<script setup>
import { color, createRandom, defineSketch, mapRange, poissonDisk } from "@canvascraft/core"

const scatter = defineSketch({
  settings: { background: "#1d2d44" },
  sketch: () => {
    const random = createRandom("scatter")
    const stops = ["#2a9d8f", "#e9c46a", "#f4a261", "#e63946"]
    let points = []

    return {
      resize: ({ width, height }) => {
        points = poissonDisk({ width, height, minDistance: 16, random: random.value })
      },
      render: ({ context }) => {
        for (const [x, y] of points) {
          const t = mapRange(random.noise2D(x / 250, y / 250), -1, 1, 0, 1)
          context.fillStyle = color.toCss(color.gradient(stops, t))
          context.beginPath()
          context.arc(x, y, 1 + t * 6, 0, Math.PI * 2)
          context.fill()
        }
      },
    }
  },
})
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="scatter" />
  </ClientOnly>
</div>

## Where to find them

| Page                               | What's in it                                                     |
| ---------------------------------- | ---------------------------------------------------------------- |
| [Numbers and easing](./numbers)    | `lerp`, `mapRange`, `clamp`, wrapping, angles and easing curves  |
| [Vectors and curves](./vectors)    | The `vec2` helpers for `[x, y]` points                           |
| [Shapes and paths](./shapes)       | Grids, even scatters, and smoothing, hatching and clipping paths |
| [Triangles and cells](./meshes)    | Delaunay triangles, Voronoi cells and relaxing points            |
| [Finding neighbours](./neighbours) | A spatial hash and a quadtree for "what's near this point?"      |
| [Colour](./colour)                 | Mixing, gradients, palettes and OKLCH adjustments                |
