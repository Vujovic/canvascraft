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
