# @canvascraft/vue

Vue 3 components for [`@canvascraft/core`](https://www.npmjs.com/package/@canvascraft/core): creative-coding sketches
with print sizes, an animation loop, PNG export and loop recording.

```sh
pnpm add @canvascraft/core @canvascraft/vue
```

Requires Vue 3.5+.

## Usage

```ts
// sketches/circles.ts
import {createRandom, defineSketch} from "@canvascraft/core"

export default defineSketch(
    {dimensions: "A4", units: "cm", pixelsPerInch: 300, background: "#f4efe6", animate: true, duration: 4},
    () => {
        const random = createRandom("seed")
        const points = Array.from({length: 200}, () => random.insideCircle(8))

        return ({context, width, height, playhead}) => {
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
  import {Sketch, SketchControls} from "@canvascraft/vue"
  import circles from "./sketches/circles"
</script>

<template>
  <div style="height: 100vh">
    <Sketch :sketch="circles.sketch" :settings="circles.settings" v-slot="controls">
      <SketchControls :controls/>
    </Sketch>
  </div>
</template>
```

`<Sketch>` fills its parent, so give the parent a height. `<SketchControls>` is an optional toolbar.

**Hotkeys:** ⌘/Ctrl+S export · ⌘/Ctrl+Shift+S record loop · Space play/pause · Esc cancel recording

## Settings

| Setting         | Default                 | Description                                                                                       |
|-----------------|-------------------------|---------------------------------------------------------------------------------------------------|
| `dimensions`    | fill parent             | `[width, height]` in `units`, or `"A3"`–`"A6"`, `"letter"`, `"tabloid"`, `"postcard"`, `"poster"` |
| `units`         | `"px"` or preset's unit | `"px"`, `"in"`, `"cm"`, `"mm"`, `"pt"`: what you draw in                                          |
| `pixelsPerInch` | `72`                    | Export resolution for physical units (use `300` for print)                                        |
| `orientation`   |                         | `"portrait"` or `"landscape"`                                                                     |
| `bleed`         | `0`                     | Extra margin around the trim, in `units`                                                          |
| `scaleToFit`    | `true`                  | Shrink the canvas to fit its parent (never enlarges)                                              