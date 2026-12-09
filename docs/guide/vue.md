# Vue

`@canvascraft/vue` puts sketches in Vue apps, and redraws them when your reactive state changes.

```sh
pnpm add @canvascraft/core @canvascraft/vue
```

## Show a sketch

The `Sketch` component takes a sketch made with `defineSketch` and fills its parent, so give the parent a size:

```vue
<script setup lang="ts">
import { Sketch } from "@canvascraft/vue"
import circles from "./sketches/circles"
</script>

<template>
  <div style="height: 400px">
    <Sketch :sketch="circles" />
  </div>
</template>
```

Settings passed with `:settings` are merged over the sketch's own, so you can change one without touching the sketch,
for example `:settings="{ fps: 30 }"`.

## Reactive sketches

The render function is tracked like a Vue `computed`. When it reads a `ref` or a `reactive` value, a change to that
value redraws the sketch. Nothing else is needed:

```vue
<!-- RingsSketch.vue -->
<script setup lang="ts">
import { defineSketch } from "@canvascraft/core"
import { Sketch } from "@canvascraft/vue"
import { ref } from "vue"

const hue = ref(200)

const rings = defineSketch({
  settings: { background: "#1d2d44" },
  sketch: () => {
    return ({ context, width, height }) => {
      const size = Math.min(width, height)
      context.lineWidth = size * 0.02

      for (let i = 1; i <= 12; i++) {
        context.strokeStyle = `hsl(${hue.value + i * 8} 70% ${40 + i * 3}%)`
        context.beginPath()
        context.arc(width / 2, height / 2, (size * 0.45 * i) / 12, 0, Math.PI * 2)
        context.stroke()
      }
    }
  },
})
</script>

<template>
  <input v-model.number="hue" type="range" min="0" max="360" />
  <div style="height: 400px">
    <Sketch :sketch="rings" />
  </div>
</template>
```

Drag the slider to change `hue`:

<script setup>
import { defineSketch, param } from "@canvascraft/core"
import { ref } from "vue"

const hue = ref(200)

const rings = defineSketch({
  settings: { background: "#1d2d44" },
  sketch: () => {
    return ({ context, width, height }) => {
      const size = Math.min(width, height)
      context.lineWidth = size * 0.02

      for (let i = 1; i <= 12; i++) {
        context.strokeStyle = `hsl(${hue.value + i * 8} 70% ${40 + i * 3}%)`
        context.beginPath()
        context.arc(width / 2, height / 2, (size * 0.45 * i) / 12, 0, Math.PI * 2)
        context.stroke()
      }
    }
  },
})

const orbit = defineSketch({
  settings: { background: "#1d2d44", animate: true, duration: 4 },
  params: {
    count: param.int(36, { min: 6, max: 72 }),
    spread: param.number(0.28, { min: 0, max: 0.4, step: 0.01 }),
    hue: param.number(0, { min: 0, max: 360, step: 1 }),
  },
  sketch: () => {
    return ({ context, width, height, playhead, params }) => {
      const size = Math.min(width, height)

      for (let i = 0; i < params.count; i++) {
        const angle = (i / params.count + playhead) * Math.PI * 2
        const wave = (Math.sin((playhead + (i % 6) / 6) * Math.PI * 2) + 1) / 2
        const distance = size * (0.12 + params.spread * wave)
        const x = width / 2 + Math.cos(angle) * distance
        const y = height / 2 + Math.sin(angle) * distance

        context.fillStyle = `hsl(${params.hue + (i / params.count) * 360} 75% 65%)`
        context.beginPath()
        context.arc(x, y, size * 0.025, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
</script>

<input v-model.number="hue" type="range" min="0" max="360" style="width: 100%; margin-bottom: 8px" />

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="rings" />
  </ClientOnly>
</div>

## Params

For a sketch with [params](./params), the component's slot gives you the values and a way to change them:

```vue
<Sketch :sketch="grid" v-slot="{ params, setParams }">
  <button @click="setParams({ seed: params.seed + 1 })">New seed</button>
</Sketch>
```

`setParams` checks values the same way as `manager.params.set`.

## Params panel

Add `panel` and the sketch gets a floating panel with a control for each param, plus undo, save, playback and export:

```vue
<Sketch :sketch="orbit" panel />
```

This sketch has three params, `count`, `spread` and `hue`. Click the **+** in its corner to open the panel:

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="orbit" panel />
  </ClientOnly>
</div>

The [Params panel](./panel) page covers its controls, options and colours.

## Build your own

To make your own controls, use what the slot gives you: `params`, `setParams()` and `resetParams()`, `state` (with
`playing`, `frame`, `playhead` and more), `play()`, `pause()`, `togglePlay()`, `seek(time)`, `exportFrame()`,
`record()`, and `history` with `undo()`, `redo()`, `save()` and `revert()`.

```vue
<Sketch :sketch="orbit" v-slot="{ state, togglePlay }">
  <button @click="togglePlay">{{ state.playing ? "Pause" : "Play" }}</button>
</Sketch>
```

## useSketch

To render the canvas yourself, use `useSketch` in your own component. It returns the same controls as the slot.

```vue
<script setup lang="ts">
import { useSketch } from "@canvascraft/vue"
import { useTemplateRef } from "vue"
import circles from "./sketches/circles"

const canvas = useTemplateRef<HTMLCanvasElement>("canvas")
const { state, togglePlay } = useSketch(canvas, circles)
</script>

<template>
  <div style="height: 400px">
    <canvas ref="canvas" />
  </div>
</template>
```
