# Sketches

A sketch has two parts: **settings**, which say how big it is and whether it animates, and a **sketch function**,
which draws.

## Setup and render

The sketch function runs once. Use it to prepare things, like random positions or loaded images. It returns a render
function, which draws a frame.

```ts
const sketch = defineSketch({
  settings: { background: "#f4efe6" },
  sketch: () => {
    // Setup: runs once
    const random = createRandom("hello")

    return ({ context, width, height }) => {
      // Render: runs for every frame
    }
  },
})
```

The sketch function can be `async`, for example to wait for an image:

```ts
sketch: async () => {
  const image = new Image()
  image.src = "/photo.jpg"
  await image.decode()

  return ({ context, width, height }) => context.drawImage(image, 0, 0, width, height)
}
```

## Props

Both functions get the same props. These are the ones you'll use most:

| Prop                | What it is                                                        |
| ------------------- | ----------------------------------------------------------------- |
| `context`           | The canvas 2D context to draw with                                |
| `width`, `height`   | The size of the sketch                                            |
| `time`, `deltaTime` | Seconds since the start, and since the last frame                 |
| `frame`             | The frame number                                                  |
| `playhead`          | Goes from 0 to 1 over each loop, when `duration` is set           |
| `pointer`           | Where the pointer is, in sketch units: `x`, `y`, `inside`, `down` |
| `requestRender()`   | Draws again on the next frame, for sketches that are still        |

[See all props](/api/SketchProps)

## Size

Without `dimensions`, the sketch fills its parent element and follows it when it resizes. This is the easiest way to
start.

With `dimensions: [1920, 1080]`, the sketch is always 1920 × 1080. The preview shrinks to fit the parent, and exports
come out at the full size.

## Hooks

Instead of a render function, the sketch function can return an object of hooks. The most useful one is `resize`,
which runs before the first frame and after every size change. Use it to lay things out for the current size.

This sketch fills its box with a grid of circles. Resize your browser window and the grid adapts. The seed stays the
same, so the pattern only grows or shrinks.

```ts
import { createRandom, defineSketch } from "@canvascraft/core"

type Cell = { x: number; y: number; radius: number; color: string }

const grid = defineSketch({
  settings: { background: "#f4efe6" },
  sketch: () => {
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
    const size = 60
    let cells: Cell[] = []

    return {
      resize: ({ width, height }) => {
        const random = createRandom("grid")
        cells = []
        for (let y = size / 2; y < height; y += size) {
          for (let x = size / 2; x < width; x += size) {
            cells.push({ x, y, radius: random.range(0.15, 0.45) * size, color: random.pick(palette) })
          }
        }
      },
      render: ({ context }) => {
        for (const { x, y, radius, color } of cells) {
          context.fillStyle = color
          context.beginPath()
          context.arc(x, y, radius, 0, Math.PI * 2)
          context.fill()
        }
      },
    }
  },
})
```

<script setup lang="ts">
import { createRandom, defineSketch } from "@canvascraft/core"

import { fan } from "./sketches/seams"

type Cell = { x: number; y: number; radius: number; color: string }

const grid = defineSketch({
  settings: { background: "#f4efe6" },
  sketch: () => {
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
    const size = 60
    let cells: Cell[] = []

    return {
      resize: ({ width, height }) => {
        const random = createRandom("grid")
        cells = []
        for (let y = size / 2; y < height; y += size) {
          for (let x = size / 2; x < width; x += size) {
            cells.push({ x, y, radius: random.range(0.15, 0.45) * size, color: random.pick(palette) })
          }
        }
      },
      render: ({ context }) => {
        for (const { x, y, radius, color } of cells) {
          context.fillStyle = color
          context.beginPath()
          context.arc(x, y, radius, 0, Math.PI * 2)
          context.fill()
        }
      },
    }
  },
})
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="grid" />
  </ClientOnly>
</div>

The other hooks are for special cases:

| Hook     | Runs                                                    |
| -------- | ------------------------------------------------------- |
| `render` | For every frame                                         |
| `resize` | Before the first frame and after every size change      |
| `begin`  | Before a recording starts                               |
| `end`    | After a recording ends                                  |
| `unload` | Before the sketch is replaced or removed; clean up here |

[See all hooks](/api/SketchHooks)

## Seams between shapes

When two shapes share an edge, a faint line can show between them, like in the left fan below. The canvas smooths
every edge on its own, so where an edge cuts through a pixel, each shape covers only part of it and the background
shows through. The right fan is the same sketch with `supersample: 2`.

<div style="display: flex; gap: 16px">
  <div style="flex: 1; height: 280px">
    <ClientOnly>
      <Sketch :sketch="fan(1)" />
    </ClientOnly>
  </div>
  <div style="flex: 1; height: 280px">
    <ClientOnly>
      <Sketch :sketch="fan(2)" />
    </ClientOnly>
  </div>
</div>

Ways to fix it, simplest first:

**Draw it as one shape.** When the pieces share a colour, add them all to one path and fill once. There's no shared
edge left to show.

**Snap straight edges to pixels.** `snapToPixel` rounds a coordinate to a whole real pixel, so an edge never cuts
through one. Snap both sides of every tile, so neighbours end and start at exactly the same place:

```ts
import { createSketch, snapToPixel } from "@canvascraft/core"

const size = 37.5

createSketch(canvas, () => ({ context, width, height, scaleX, scaleY }) => {
  context.fillStyle = "#11edf8"
  for (let y = 0; y < height; y += size) {
    for (let x = 0; x < width; x += size) {
      const x0 = snapToPixel(x, scaleX)
      const y0 = snapToPixel(y, scaleY)
      const x1 = snapToPixel(x + size, scaleX)
      const y1 = snapToPixel(y + size, scaleY)
      context.fillRect(x0, y0, x1 - x0, y1 - y0)
    }
  }
})
```

**Supersample.** For curves and diagonals, draw at a higher resolution and scale down. Seams get much fainter, though
not always gone. It costs the square of the factor: `2` draws four times the pixels, so keep it low for animations.

```ts
createSketch(canvas, sketch, { supersample: 2 })
```

**Overlap a little.** Stroking each shape with its own fill colour, one pixel wide (`lineWidth = 1 / scaleX`), covers
the gap. Shapes grow by half a pixel, which is fine for tiles but not for fine detail.

**Export SVG for print.** Vectors have no pixels, so an [SVG export](/guide/export#save-as-svg) has no seams at any
size.
