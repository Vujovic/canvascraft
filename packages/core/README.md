# @canvascraft/core

Creative-coding sketches in TypeScript: print sizes and physical units, a deterministic animation loop, PNG export,
frame-perfect loop recording and a set of dependency-free helpers (random, noise, colour, geometry). Framework-agnostic.

For Vue, see [`@canvascraft/vue`](https://www.npmjs.com/package/@canvascraft/vue).

```sh
pnpm add @canvascraft/core
```

## Quick start

```ts
import { createRandom, createSketch, defineSketch } from "@canvascraft/core"

const circles = defineSketch({ dimensions: "A4", units: "cm", pixelsPerInch: 300, background: "#f4efe6" }, () => {
  const random = createRandom("seed")
  return ({ context, width, height }) => {
    context.beginPath()
    context.arc(width / 2, height / 2, random.range(2, 6), 0, Math.PI * 2)
    context.fill()
  }
})

const manager = await createSketch(document.querySelector("canvas")!, circles.sketch, circles.settings)
```

The canvas must be inside an element; it is sized to fit that parent. You draw in your own units (`cm` above), and
the canvas is scaled for you.

## Sketches

A sketch is a function that runs once and returns either a render function or an object of hooks. It may be `async`,
for example to load images first.

```ts
const sketch = defineSketch({ animate: true, duration: 4 }, ({ context }) => ({
  resize: ({ width, height }) => {}, // after every size change
  begin: () => {}, // before a recording starts
  render: ({ playhead }) => {}, // every frame
  end: () => {}, // after a recording ends
  unload: () => {}, // before reload or destroy
}))
```

Every hook receives the same `props`:

| Props                                       |                                                                   |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `canvas`, `context`, `settings`             | `context` is typed from `settings.context`                        |
| `width`, `height`, `units`                  | the drawing size in your units, bleed included                    |
| `trimWidth`, `trimHeight`, `bleed`          | the size without bleed, and the bleed                             |
| `canvasWidth`, `canvasHeight`, `pixelRatio` | the real canvas size in pixels                                    |
| `time`, `deltaTime`, `frame`, `playhead`    | seconds, seconds since the last frame, frame number, 0→1 per loop |
| `fps`, `duration`, `totalFrames`            |                                                                   |
| `playing`, `exporting`, `recording`         | `exporting` is true while a frame or recording is being saved     |
| `play()`, `pause()`, `togglePlay()`         |                                                                   |
| `requestRender()`                           | render once on the next frame (for sketches that don't animate)   |

## Params

Params are a sketch's tweakable values, typed from their schema. Changing one renders again; params marked
`reload: true` run setup again (seeds do by default).

```ts
import { createRandom, createSketch, defineSketch, param } from "@canvascraft/core"

const grid = defineSketch({
  settings: { dimensions: "A4", units: "cm" },
  params: {
    seed: param.seed(1),
    count: param.int(12, { min: 2, max: 40, reload: true }),
    size: param.number(0.4, { min: 0, max: 1, step: 0.01 }),
    shape: param.select("circle", ["circle", "square"]),
  },
  sketch: ({ params }) => {
    const random = createRandom(params.seed) // setup reads seed and count
    return ({ context, params }) => {} // params.shape: "circle" | "square"
  },
})

const manager = await createSketch(canvas, grid)
manager.params.set({ size: 0.6 }) // checked against the schema: clamped, rounded or rejected
```

| Builder                                   | Value                   |
| ----------------------------------------- | ----------------------- |
| `param.number(value, { min, max, step })` | `number`                |
| `param.int(value, { min, max, step })`    | whole `number`          |
| `param.boolean(value)`                    | `boolean`               |
| `param.color(value)`                      | any CSS colour `string` |
| `param.select(value, options)`            | one of `options`        |
| `param.seed(value?)`                      | whole `number`, reloads |
| `param.vec2([x, y], { min, max, step })`  | `[x, y]`                |
| `param.text(value, { multiline })`        | `string`                |

Every builder also takes `label` and `reload`. `manager.params` has `values`, `get`, `set`, `reset`, `subscribe`,
`toJSON` and `fromJSON`. Exports save the params too (see `exportParams`), so any image can be made again.

## Settings

| Setting                       | Default            |                                                                   |
| ----------------------------- | ------------------ | ----------------------------------------------------------------- |
| `dimensions`                  | fill parent        | `[width, height]` in `units`, or a paper size like `"A4"`         |
| `units`                       | `"px"`             | `"px"`, `"in"`, `"cm"`, `"mm"`, `"pt"`; paper sizes use their own |
| `pixelsPerInch`               | `72`               | sets the export resolution for physical units                     |
| `orientation`                 | as given           | `"portrait"` or `"landscape"` swaps width and height if needed    |
| `bleed`                       | `0`                | extra margin around the trim size, in `units`                     |
| `scaleToFit`, `padding`       | `true`, `40`       | shrink the preview to fit the parent, keeping `padding` px free   |
| `pixelRatio`                  | screen's           | preview pixel ratio                                               |
| `exportPixelRatio`            | `1`                | export pixel ratio                                                |
| `context`, `attributes`       | `"2d"`             | `"webgl"` or `"webgl2"`, and the context's creation attributes    |
| `background`                  | none               | CSS colour filled before each 2D frame, or `"transparent"`        |
| `animate`, `playing`          | `false`, `true`    | run the loop, and whether it starts playing                       |
| `fps`, `duration`, `loop`     | `60`, none, `true` | `duration` in seconds; needed for `playhead` and recording        |
| `name`, `timestamp`           | `"sketch"`, `true` | export file name, with a date and time in front                   |
| `encoding`, `encodingQuality` | `"image/png"`      | or `"image/jpeg"`, `"image/webp"` with a quality from 0 to 1      |
| `hotkeys`                     | `true`             | `false` turns them off; a map changes single keys (see below)     |
| `exportParams`                | `true`             | save params as a `.json` next to frames and inside recordings     |

Paper sizes: `A3`, `A4`, `A5`, `A6`, `letter`, `tabloid`, `postcard`, `poster`.

## Manager

`createSketch` resolves to a manager:

```ts
manager.play() // also pause() and togglePlay()
manager.seek(1.5) // jump to 1.5 s and render
manager.render() // render right away
manager.update({ fps: 30 }) // merges into the current settings
manager.update(settings, { replace: true }) // replaces them; left-out keys go back to defaults
await manager.exportFrame() // downloads a PNG; { download: false } just returns the Blob
await manager.record({ onProgress, signal }) // renders every frame of `duration` into a zip
await manager.reload(nextSketch) // swap the sketch, keeping the canvas
const unsubscribe = manager.subscribe((props) => {}) // called now and on every change
manager.destroy()
```

`update` can't change `context`; create a new canvas for that.

## Hotkeys

| Action            | Default                        |
| ----------------- | ------------------------------ |
| `exportFrame`     | ⌘/Ctrl+S                       |
| `record`          | ⌘/Ctrl+Shift+S                 |
| `cancelRecording` | Esc                            |
| `togglePlay`      | Space (animated sketches only) |

Only the sketch used last (created or clicked) reacts, and never while you type in a field. Change or turn off single
keys with a map; modifiers are `mod` (⌘ on Mac, Ctrl elsewhere), `ctrl`, `meta`, `alt` and `shift`:

```ts
createSketch(canvas, sketch, { hotkeys: { togglePlay: "p", record: false } })
```

## Recording

`record()` renders every frame from 0 to `duration` at exactly `fps`, independent of how fast your machine is, and
saves them as numbered images (`000.png`, `001.png`, …, padded to the frame count) in a zip. Frames are streamed into the zip as they are
rendered. To turn them into a video:

```sh
ffmpeg -framerate 60 -i %03d.png -c:v libx264 -pix_fmt yuv420p out.mp4
```

## Helpers

All helpers are dependency-free and documented in your editor.

- **Random and noise:** `createRandom(seed)` gives a seeded `Random` with `range`, `gaussian`, `pick`, `shuffle`,
  `weighted`, `pickWeighted`, `insideCircle`, `onSphere`, `noise1D` to `noise4D`, `loopNoise` (seamless loops from
  `playhead`), `fork(name)` and more. `randomSeed()` makes a new seed; `createNoise(random)` gives noise on its own.
- **Math:** `clamp`, `lerp`, `inverseLerp`, `mapRange`, `smoothstep`, `wrap`, `mod`, `fract`, `pingPong`, `damp`,
  `lerpFrames`, `linspace`, `degToRad`, `radToDeg`, …
- **Easing:** `linear` plus `easeIn`/`easeOut`/`easeInOut` for Quad, Cubic, Quart, Quint, Sine, Expo, Circ and Back.
- **Sampling:** `grid(cols, rows)` for UV grids and `poissonDisk({ width, height, minDistance })` for even scatter.
- **`vec2`:** `add`, `sub`, `scale`, `lerp`, `dot`, `cross`, `length`, `distance`, `normalize`, `rotate`, …
- **`color`:** parse any CSS colour, convert to hex, HSL or OKLCH, `mix`, `gradient`, `scale`, `adjust`, `blend`,
  `contrastRatio`, …
- **`geometry`:** `bounds`, `pathLength`, `polygonArea`, `pointInPolygon`, clipping to boxes and circles, `hatchPolygon`
  for plotter fills, `chaikin` and `catmullRom` smoothing, `resample`.
- **Units:** `convert(value, from, to, pixelsPerInch)` and `paperSizes`.

```ts
import { color, geometry, mapRange, vec2 } from "@canvascraft/core"
```

## License

MIT
