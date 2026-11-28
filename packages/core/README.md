# @canvascraft/core

Creative-coding sketches in TypeScript: print sizes and units, a deterministic animation loop,
PNG export and frame-perfect loop recording. Framework-agnostic.

For Vue, see `@canvascraft/vue`.

```sh
pnpm add @canvascraft/core
```

```ts
import {createSketch, defineSketch, createRandom} from "@canvascraft/core"

const circles = defineSketch({dimensions: "A4", units: "cm", pixelsPerInch: 300, background: "#f4efe6"}, () => {
    const random = createRandom("seed")
    return ({context, width, height}) => {
        context.beginPath()
        context.arc(width / 2, height / 2, random.range(2, 6), 0, Math.PI * 2)
        context.fill()
    }
})

await createSketch(document.querySelector("canvas")!, circles.sketch, circles.settings)
```

**Hotkeys:** ⌘/Ctrl+S export · ⌘/Ctrl+Shift+S record loop · Space play/pause · Esc cancel recording

## Settings

| Setting                                | Default     |                                                  |
|----------------------------------------|-------------|--------------------------------------------------|
| `dimensions`                           | fill parent | `[w, h]` in `units`, or `'A4'`, `'letter'`, …    |
| `units` / `pixelsPerInch`              | `'px'` / 72 | draw in cm/mm/in; ppi sets export resolution     |
| `orientation`, `bleed`                 |             |                                                  |
| `animate`, `fps`, `duration`, `loop`   |             | `playhead` goes 0→1 per loop                     |
| `context`                              | `'2d'`      | `'webgl'`, `'webgl2'` (typed via `defineSketch`) |
| `background`                           | none        | CSS colour or `'transparent'` (2D)               |
| `name`, `encoding`, `exportPixelRatio` |             | export file naming and format                    |

## Recording to video

`record()` writes a zip of numbered PNGs.
