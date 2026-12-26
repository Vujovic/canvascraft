# Export and recording

## Save a frame

Click a sketch and press **⌘/Ctrl+E** to download the current frame as a PNG. From code, call `exportFrame()` on the
manager:

```ts
const manager = await createSketch(canvas, sketch)

await manager.exportFrame() // downloads a PNG
const blob = await manager.exportFrame({ download: false }) // just returns it
```

A sketch with a fixed size, like `dimensions: [1920, 1080]`, exports at exactly that size, however small the preview
is. A sketch that fills its parent exports at the parent's size.

## Record an animation

Press **⌘/Ctrl+Shift+E** to record an animation, and **Esc** to cancel. Recording needs a `duration`. It renders
every frame of one loop, one by one at exactly your `fps`, and downloads them as numbered PNGs in a zip: `000.png`,
`001.png`, and so on.

Try it on this sketch: click the **+** to open the panel, then **Settings**. **Record** saves its 4-second loop.

<script setup>
import { defineSketch, easeInOutCubic, pingPong } from "@canvascraft/core"

const orbit = defineSketch({
  settings: { background: "#1d2d44", animate: true, duration: 4 },
  sketch: () => {
    const count = 36

    return ({ context, width, height, playhead }) => {
      const size = Math.min(width, height)

      for (let i = 0; i < count; i++) {
        const angle = (i / count + playhead) * Math.PI * 2
        const t = easeInOutCubic(pingPong(playhead + (i % 6) / 6))
        const distance = size * (0.12 + 0.28 * t)
        const x = width / 2 + Math.cos(angle) * distance
        const y = height / 2 + Math.sin(angle) * distance

        context.fillStyle = `hsl(${(i / count) * 360} 75% 65%)`
        context.beginPath()
        context.arc(x, y, size * 0.025, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
</script>

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="orbit" panel />
  </ClientOnly>
</div>

From code, `record()` takes a progress callback and an `AbortSignal` to cancel:

```ts
const controller = new AbortController()

await manager.record({
  onProgress: (progress) => console.log(`${Math.round(progress * 100)}%`),
  signal: controller.signal,
})
```

## Record a GIF

Set `recordFormat: "gif"` and the same key saves one looping GIF instead of a zip:

```ts
createSketch(canvas, sketch, { animate: true, duration: 3, fps: 30, recordFormat: "gif" })
```

A GIF can only hold 256 colours, so recording renders the loop twice: once to pick the 256 colours that suit all its
frames best, and once to save them. Flat colours stay exact; smooth gradients may show some banding.

A few things to know:

- GIFs play at most 50 fps, so a 60 fps sketch is saved at 50 fps. It still plays at the right speed.
- GIFs get big fast. Keep them small, like 600 × 600 and a few seconds long.
- Transparent areas come out black, so give the sketch a `background`.
- With `loop: false` the GIF plays once instead of forever.

## Save as SVG

Set `encoding: "image/svg+xml"` and ⌘/Ctrl+E saves the frame as an SVG instead of a PNG. You keep drawing with the
normal canvas calls:

```ts
createSketch(canvas, sketch, { dimensions: "A4", units: "mm", encoding: "image/svg+xml" })
```

The SVG has the sketch's real size, like `210mm × 297mm`, so a pen plotter, Inkscape or Illustrator draws it at the
right scale. Lines stay sharp at any zoom.

What makes it into the SVG:

| Canvas                                                                                                                               | In the SVG                  |
| ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| Paths, arcs, ellipses, curves, rectangles, `roundRect` with any radii                                                                | Paths, with every transform |
| `Path2D` made inside `render`, with `fill`, `stroke` or `clip`                                                                       | Paths                       |
| Fill and stroke colours, line width, caps, joins, dashes, `globalAlpha`                                                              | The same styles             |
| Linear and radial gradients                                                                                                          | SVG gradients               |
| `fillText` and `strokeText`                                                                                                          | Real SVG text               |
| `clip()`                                                                                                                             | Clip paths                  |
| Shadows (`shadowBlur`, `shadowColor`, `shadowOffsetX`, `shadowOffsetY`)                                                              | SVG filters                 |
| `filter` with `blur`, `brightness`, `contrast`, `grayscale`, `hue-rotate`, `invert`, `opacity`, `saturate`, `sepia` or `drop-shadow` | SVG filters                 |
| Blend modes like `multiply`, `screen` and `overlay`                                                                                  | `mix-blend-mode`            |

What can't:

| Canvas                                                        | Why                                                 |
| ------------------------------------------------------------- | --------------------------------------------------- |
| Images (`drawImage`) and patterns                             | Not supported yet: they'd fill the file with pixels |
| Pixel access (`getImageData`, `putImageData`)                 | An SVG has no pixels to read                        |
| Conic gradients                                               | SVG has no conic gradient                           |
| `destination-out`, `xor` and `lighter`                        | SVG has no cut-out blending                         |
| `filter` with `url()` or lengths other than `px`              | Can't be turned into an SVG filter                  |
| `Path2D` made in setup, or from a string like `"M0 0 L10 10"` | Can't be read back, so build it in `render` instead |
| WebGL sketches                                                | SVG export only works for 2D                        |

If the sketch has params, the SVG keeps them inside the file, so it remembers how it was made. The `.json` still
downloads next to it, and `exportParams: false` turns both off.

In an animation, ⌘/Ctrl+E saves the frame you're looking at, and recording saves a zip of numbered SVGs, one per frame.

### When something can't be saved

If the sketch uses something SVG can't hold, nothing is downloaded. `exportFrame()` rejects with an `SvgExportError`
that lists what went wrong:

```ts
import { SvgExportError } from "@canvascraft/core"

try {
  await manager.exportFrame()
} catch (error) {
  if (error instanceof SvgExportError) console.log(error.unsupported) // [{ method: "drawImage", count: 3 }]
}
```

Exports started with a hotkey can't reject to you, so they go to `manager.onError` instead. In Vue, listen with
`<Sketch @error="...">`, or read the `error` ref from `useSketch`:

```ts
manager.onError((error) => showMessage(String(error)))
```

## Make a video

To turn the frames into a video, unzip them and run [ffmpeg](https://ffmpeg.org) in that folder:

```sh
ffmpeg -framerate 60 -i %03d.png -c:v libx264 -pix_fmt yuv420p out.mp4
```

Use your sketch's `fps` for `-framerate`. `%03d` matches three-digit names; the digits follow the frame count, so a
recording of 1000 frames or more needs `%04d`.

## Export settings

| Setting            | Default       | What it does                                           |
| ------------------ | ------------- | ------------------------------------------------------ |
| `name`             | `"sketch"`    | The file name                                          |
| `timestamp`        | `true`        | Puts the date and time in front of the file name       |
| `encoding`         | `"image/png"` | Or `"image/jpeg"`, `"image/webp"` or `"image/svg+xml"` |
| `encodingQuality`  | none          | Quality from 0 to 1, for JPEG and WebP                 |
| `recordFormat`     | `"zip"`       | Or `"gif"` for one looping GIF                         |
| `exportPixelRatio` | `1`           | Set to `2` to export at twice the size                 |
| `exportParams`     | `true`        | Saves the params as a `.json` file next to each export |

[See all settings](/api/SketchSettings)

Saving the params means you can always make an image again. The `.json` holds the `time` and the `params`. Pass the
whole file back to load the params:

```ts
manager.params.fromJSON(await file.text())
```

With the [params panel](./panel) on, you can drop the `.json` onto the sketch instead.

## Change one export

The settings above apply to every export. To change one export only, pass the same options to the call:

```ts
await manager.exportFrame({ encoding: "image/jpeg", encodingQuality: 0.9 })
await manager.exportFrame({ exportPixelRatio: 4 })
await manager.record({ recordFormat: "gif" })
```

`exportFrame()` takes `encoding`, `encodingQuality` and `exportPixelRatio`. `record()` takes those too, plus
`recordFormat`. The sketch's settings stay as they were.

The [params panel](./panel) uses these options. Next to Export, it has pickers for the format (PNG, JPEG, WebP or SVG)
and the scale (1×, 2× or 4×). Record has its own two: a ZIP of images in any of those formats or a GIF, and the scale.
They start at the sketch's settings and only change the button next to them; the hotkeys keep using the settings.

## Hotkeys

| Action            | Default        |
| ----------------- | -------------- |
| `exportFrame`     | ⌘/Ctrl+E       |
| `record`          | ⌘/Ctrl+Shift+E |
| `cancelRecording` | Esc            |
| `togglePlay`      | Space          |
| `saveState`       | ⌘/Ctrl+S       |
| `revert`          | ⌘/Ctrl+Alt+Z   |
| `undo`            | ⌘/Ctrl+Z       |
| `redo`            | ⌘/Ctrl+Shift+Z |

[See all hotkeys](/api/HotkeyMap)

The last four act on params, so only sketches with params use them. Only the sketch you used last reacts, and never
while you're typing in a field. To change a key or turn one off, pass a map:

```ts
createSketch(canvas, sketch, { hotkeys: { togglePlay: "p", record: false } })
```

`hotkeys: false` turns them all off.
