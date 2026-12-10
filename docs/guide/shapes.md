<script setup>
import letters from "./shapes/letters"
</script>

# Shapes and paths

Helpers for placing points and working with lines and shapes.

## Sampling

```ts
import { grid, poissonDisk } from "@canvascraft/core"

grid(10) // 100 points [u, v] from 0 to 1, at the centres of a 10 × 10 grid
poissonDisk({ width, height, minDistance: 20, random: random.value }) // even, natural-looking scatter
```

Pass `random.value` from a seeded generator to `poissonDisk` to get the same points every time.

To join points into triangles, split the canvas into cells around them, or spread them out more evenly, see
[Triangles and cells](./meshes). To find the points near another point, see
[Finding neighbours](./neighbours).

## Geometry

The `geometry` helpers work on paths: arrays of `[x, y]` points.

```ts
import { geometry } from "@canvascraft/core"

const star = geometry.star([width / 2, height / 2], 120, 50, 5) // 5 tips, 120 out and 50 in
geometry.chaikin(star, 3, true) // a smoothed copy of the star
geometry.hatchPolygon(star, Math.PI / 4, 6) // lines that fill the star, 6 apart
```

To draw a path, add it to the canvas path with `tracePath`, then fill or stroke it. Pass `true` to close it:

```ts
context.beginPath()
geometry.tracePath(context, star, true)
context.fill()
```

| Function                                                | What it does                               |
| ------------------------------------------------------- | ------------------------------------------ |
| `polygon`, `star`, `circle`                             | Build a shape as a path                    |
| `tracePath(context, path, closed)`                      | Draw a path on the canvas                  |
| `chaikin(path, iterations)`, `catmullRom(points)`       | Smooth a path                              |
| `resample(path, spacing)`                               | Evenly spaced points along a path          |
| `hatchPolygon(shape, angle, spacing)`                   | Fill a shape with parallel lines           |
| `clipPolylinesToBox`, `clipPolylinesToCircle`           | Cut lines to a box or a circle             |
| `segmentIntersection`, `closestPointOnSegment`          | Where two lines cross, or the nearest spot |
| `bounds`, `pathLength`, `polygonArea`, `pointInPolygon` | Measure paths                              |

[See all geometry helpers](/api/geometry)

## Text

`textToPoints` fills a piece of text with points on an even grid. Place it the way you'd place `fillText`, and set
how far apart the points are with `spacing`:

```ts
import { textToPoints } from "@canvascraft/core"

const points = textToPoints("craft", {
  font: "900 200px sans-serif",
  x: width / 2,
  y: height / 2,
  align: "center",
  baseline: "middle",
  spacing: 8,
})
```

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="letters" />
  </ClientOnly>
</div>

Each point above is a small hexagon from `geometry.polygon`. Fractal noise sets its size and turn, and its colour comes
from where it sits across the canvas. The font size and the spacing follow the canvas, so the points are worked out
again in `resize`.

A web font has to be loaded before you use it, or the browser draws a fallback font. Load it in setup:

```ts
const sketch = defineSketch({
  sketch: async () => {
    await document.fonts.load("900 200px Inter")
    return ({ context, width, height }) => {
      const points = textToPoints("craft", {
        font: "900 200px Inter",
        x: width / 2,
        y: height / 2,
        align: "center",
      })
    }
  },
})
```

<<< ./shapes/letters.ts
