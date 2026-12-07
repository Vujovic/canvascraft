# @canvascraft/vue

Vue 3 components for [`@canvascraft/core`](https://www.npmjs.com/package/@canvascraft/core): creative-coding sketches
with print sizes, an animation loop, PNG export and loop recording, that redraw when your reactive state changes.

```sh
pnpm add @canvascraft/core @canvascraft/vue
```

Requires Vue 3.5+. Sketches, settings and helpers all come from `@canvascraft/core`; see its README for the full list.

## Usage

```ts
// sketches/circles.ts
import { createRandom, defineSketch } from "@canvascraft/core"

export default defineSketch(
  { dimensions: "A4", units: "cm", pixelsPerInch: 300, background: "#f4efe6", animate: true, duration: 4 },
  () => {
    const random = createRandom("seed")
    const points = Array.from({ length: 200 }, () => random.insideCircle(8))

    return ({ context, width, height, playhead }) => {
      const r = 0.3 + 0.2 * Math.sin(playhead * Math.PI * 2)
      for (const [x, y] of points) {
        context.beginPath()
        context.arc(width / 2 + x, height / 2 + y, r, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
)
```

```vue
<script setup lang="ts">
import { Sketch, SketchControls } from "@canvascraft/vue"
import circles from "./sketches/circles"
</script>

<template>
  <div style="height: 100vh">
    <Sketch :sketch="circles.sketch" :settings="circles.settings" v-slot="controls">
      <SketchControls :controls />
    </Sketch>
  </div>
</template>
```

`<Sketch>` fills its parent, so give the parent a height. `<SketchControls>` is an optional toolbar with play/pause, a
timeline, export and record buttons.

## Reactive sketches

The render function runs inside a Vue effect. Any reactive value it reads (a `ref`, a `reactive` object, a store) is
tracked, and changing it redraws the sketch on the next frame. Nothing else is needed, even for sketches that don't
animate:

```ts
// params.ts
import { reactive } from "vue"
export const params = reactive({ count: 12, radius: 0.4 })
```

```ts
// sketches/grid.ts
import { defineSketch } from "@canvascraft/core"
import { params } from "../params"

export default defineSketch({ dimensions: [10, 10], units: "cm" }, () => ({ context, width }) => {
  const step = width / params.count
  for (let i = 0; i < params.count; i++) {
    context.beginPath()
    context.arc(step * (i + 0.5), width / 2, params.radius, 0, Math.PI * 2)
    context.fill()
  }
})
```

Bind `params` to inputs anywhere in your app and the sketch follows. Pass `:reactive="false"` to turn the tracking off.

## `<Sketch>`

| Prop       | Type                                      | Default |                                                                   |
| ---------- | ----------------------------------------- | ------- | ----------------------------------------------------------------- |
| `sketch`   | `SketchFn` or a `defineSketch` definition |         | changing it reloads the sketch on the same canvas                 |
| `settings` | `SketchSettings`                          | `{}`    | reactive; merged over a definition's settings, applied right away |
| `reactive` | `boolean`                                 | `true`  | redraw when reactive state read during render changes             |

- **Slot:** the default slot receives the controls (see below), so you can build your own toolbar.
- **Event:** `@ready` fires with the core `SketchManager` once the sketch has loaded.
- **Template ref:** exposes `manager`, `error` and the same controls.
- Changing `settings.context` (for example `"2d"` to `"webgl2"`) creates a fresh `<canvas>`, because a canvas can't
  switch context.

The typed context comes from `settings.context`; `defineSketch` keeps the two in sync, so prefer it over separate
`sketch` and `settings` values.

## Controls

The slot, the template ref and `useSketch` all give the same controls:

| Control                             |                                                                                                                                                                                     |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `params`, `setParams(changes)`      | readonly, reactive param values, and a way to change them (see below)                                                                                                               |
| `state`                             | readonly, reactive: `time`, `frame`, `playhead`, `fps`, `duration`, `totalFrames`, `playing`, `exporting`, `recording`, `width`, `height`, `canvasWidth`, `canvasHeight`, `animate` |
| `play()`, `pause()`, `togglePlay()` |                                                                                                                                                                                     |
| `seek(time)`                        | jump to a time in seconds and render                                                                                                                                                |
| `render()`                          | render right away                                                                                                                                                                   |
| `exportFrame(options?)`             | download a frame; `{ download: false }` just returns the Blob                                                                                                                       |
| `record(options?)`                  | record the loop to a zip; takes `onProgress` and an abort `signal`                                                                                                                  |

```vue
<Sketch :sketch="circles.sketch" :settings="circles.settings" v-slot="{ state, togglePlay }">
  <button @click="togglePlay">{{ state.playing ? "Pause" : "Play" }} {{ state.frame }}</button>
</Sketch>
```

## Params

Pass a whole definition with params, and the controls get them, typed and reactive:

```vue
<Sketch :sketch="grid" v-slot="{ params, setParams }">
  <input type="range" min="2" max="40" :value="params.count" @input="setParams({ count: +($event.target as HTMLInputElement).value })" />
</Sketch>
```

`setParams` goes through the same checks as `manager.params.set`. Values set before the sketch has loaded are applied
once it has, and they carry over when the sketch is recreated. A params panel built from the schema is coming next.

## `useSketch`

For your own component, `useSketch` drives any canvas you render. The canvas still needs a parent element to size
itself against.

```vue
<script setup lang="ts">
import { useTemplateRef } from "vue"
import { useSketch } from "@canvascraft/vue"
import circles from "./sketches/circles"

const canvas = useTemplateRef<HTMLCanvasElement>("canvas")
const { manager, error, state, togglePlay } = useSketch(canvas, circles.sketch, circles.settings)
</script>

<template>
  <div style="height: 400px"><canvas ref="canvas" /></div>
</template>
```

Arguments: the canvas (ref, getter or element), the sketch (value or ref), the settings (value, ref or getter) and
`{ reactive?: boolean }`. It returns `manager` and `error` as shallow refs, plus the controls.

## Hotkeys

⌘/Ctrl+S export · ⌘/Ctrl+Shift+S record · Space play/pause · Esc cancel recording. Change or turn them off with the
`hotkeys` setting, as described in the core README.

## License

MIT
