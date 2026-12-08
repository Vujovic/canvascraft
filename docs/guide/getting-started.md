# Getting started

canvascraft runs creative coding sketches on a canvas, with a seeded random, an animation loop and one-key export.

## Install

```sh
pnpm add @canvascraft/core
```

## Add a canvas

The canvas sizes itself to fit its parent element, so give the parent a size.

```html
<div style="width: 100vw; height: 100vh">
    <canvas></canvas>
</div>
```

## Write a sketch

A sketch has settings and a sketch function. The sketch function runs once for setup and returns a render function.

```ts
import {createRandom, createSketch, defineSketch} from "@canvascraft/core"

const circles = defineSketch({
    settings: {dimensions: [1920, 1080], background: "#f4efe6"},
    sketch: () => {
        const random = createRandom("hello")
        const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
        const shapes = Array.from({length: 150}, () => ({
            x: random.range(0, 1920),
            y: random.range(0, 1080),
            radius: random.range(10, 80),
            color: random.pick(palette),
        }))

        return ({context}) => {
            for (const {x, y, radius, color} of shapes) {
                context.fillStyle = color
                context.beginPath()
                context.arc(x, y, radius, 0, Math.PI * 2)
                context.fill()
            }
        }
    },
})

await createSketch(document.querySelector("canvas")!, circles)
```

<script setup>
import { createRandom, defineSketch } from "@canvascraft/core"

const circles = defineSketch({
  settings: { dimensions: [1920, 1080], background: "#f4efe6" },
  sketch: () => {
    const random = createRandom("hello")
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
    const shapes = Array.from({ length: 150 }, () => ({
      x: random.range(0, 1920),
      y: random.range(0, 1080),
      radius: random.range(10, 80),
      color: random.pick(palette),
    }))

    return ({ context }) => {
      for (const { x, y, radius, color } of shapes) {
        context.fillStyle = color
        context.beginPath()
        context.arc(x, y, radius, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})

const pulse = defineSketch({
  settings: { dimensions: [1920, 1080], background: "#f4efe6", animate: true, duration: 4 },
  sketch: () => {
    const random = createRandom("hello")
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
    const shapes = Array.from({ length: 150 }, () => ({
      x: random.range(0, 1920),
      y: random.range(0, 1080),
      radius: random.range(10, 80),
      color: random.pick(palette),
      offset: random.range(0, 1),
    }))

    return ({ context, playhead }) => {
      for (const { x, y, radius, color, offset } of shapes) {
        const scale = 0.5 + 0.5 * Math.sin((playhead + offset) * Math.PI * 2)
        context.fillStyle = color
        context.beginPath()
        context.arc(x, y, radius * scale, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
</script>

<div style="aspect-ratio: 16 / 9">
  <ClientOnly>
    <Sketch :sketch="circles" :settings="{ padding: 0 }" />
  </ClientOnly>
</div>

This draws a 1920 × 1080 pixel image. The preview shrinks to fit the window, and the export is exactly 1920 × 1080
pixels. The seed `"hello"` gives the same circles every time.

## Make it move

Set `animate` and a `duration` in seconds. `playhead` goes from 0 to 1 over each loop, so anything driven by it loops
seamlessly. Here each circle pulses with its own random `offset`. The background is filled before every frame, so
there's nothing to clear.

```ts
const pulse = defineSketch({
    settings: {dimensions: [1920, 1080], background: "#f4efe6", animate: true, duration: 4},
    sketch: () => {
        const random = createRandom("hello")
        const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
        const shapes = Array.from({length: 150}, () => ({
            x: random.range(0, 1920),
            y: random.range(0, 1080),
            radius: random.range(10, 80),
            color: random.pick(palette),
            offset: random.range(0, 1),
        }))

        return ({context, playhead}) => {
            for (const {x, y, radius, color, offset} of shapes) {
                const scale = 0.5 + 0.5 * Math.sin((playhead + offset) * Math.PI * 2)
                context.fillStyle = color
                context.beginPath()
                context.arc(x, y, radius * scale, 0, Math.PI * 2)
                context.fill()
            }
        }
    },
})
```

<div style="aspect-ratio: 16 / 9">
  <ClientOnly>
    <Sketch :sketch="pulse" :settings="{ padding: 0 }" />
  </ClientOnly>
</div>

## Export

Click the sketch, then press ⌘/Ctrl+S to download a PNG, or ⌘/Ctrl+Shift+S to record every frame of an animation into
a zip.
