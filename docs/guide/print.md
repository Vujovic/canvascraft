# Print and units

Sketches can be made for print: you pick a paper size and a unit, draw in that unit, and export at print resolution.

## Paper sizes and units

Set `dimensions` to a paper size and `units` to the unit you want to draw in. `width` and `height` are then in that
unit:

```ts
createSketch(canvas, sketch, { dimensions: "A4", units: "cm" }) // width is 21, height is 29.7
```

| Setting         | Options                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `dimensions`    | `"A3"`, `"A4"`, `"A5"`, `"A6"`, `"letter"`, `"tabloid"`, `"postcard"`, `"poster"`, or `[width, height]` |
| `units`         | `"px"`, `"in"`, `"cm"`, `"mm"` or `"pt"`                                                                |
| `orientation`   | `"portrait"` or `"landscape"`                                                                           |
| `pixelsPerInch` | The export resolution. Default: `72`. Use `300` for print.                                              |

Paper sizes are portrait. Without `units`, they use their own: millimetres for A sizes, inches for the rest.

[See all settings](/api/SketchSettings)

## Resolution

The preview always fits the screen. The export uses `pixelsPerInch`: an A4 page at 300 pixels per inch exports as a
2480 × 3508 pixel image, sharp enough to print.

This poster is drawn in centimetres on a landscape A4 page, with a 2 cm margin and a 1.5 mm gap between tiles. Press
⌘/Ctrl+E on it to export the
full-resolution PNG.

```ts
import { createRandom, defineSketch } from "@canvascraft/core"

const poster = defineSketch({
  settings: {
    dimensions: "A4",
    orientation: "landscape",
    units: "cm",
    pixelsPerInch: 300,
    background: "#f4efe6",
  },
  sketch: () => {
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
    const margin = 2
    const gap = 0.15

    return ({ context, width, height }) => {
      const random = createRandom("poster")
      const cols = 12
      const size = (width - margin * 2) / cols
      const rows = Math.floor((height - margin * 2) / size)
      const top = (height - rows * size) / 2

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = margin + col * size
          const y = top + row * size
          const turn = random.rangeFloor(4) // one of the 4 corners
          const cx = turn === 1 || turn === 2 ? x + size - gap / 2 : x + gap / 2
          const cy = turn >= 2 ? y + size - gap / 2 : y + gap / 2

          context.fillStyle = random.pick(palette)
          context.beginPath()
          context.moveTo(cx, cy)
          context.arc(cx, cy, size - gap, (turn * Math.PI) / 2, ((turn + 1) * Math.PI) / 2)
          context.fill()
        }
      }
    }
  },
})
```

<script setup>
import { createRandom, defineSketch } from "@canvascraft/core"

const poster = defineSketch({
  settings: {
    dimensions: "A4",
    orientation: "landscape",
    units: "cm",
    pixelsPerInch: 300,
    background: "#f4efe6",
  },
  sketch: () => {
    const palette = ["#e63946", "#f4a261", "#2a9d8f", "#264653"]
    const margin = 2
    const gap = 0.15

    return ({ context, width, height }) => {
      const random = createRandom("poster")
      const cols = 12
      const size = (width - margin * 2) / cols
      const rows = Math.floor((height - margin * 2) / size)
      const top = (height - rows * size) / 2

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = margin + col * size
          const y = top + row * size
          const turn = random.rangeFloor(4) // one of the 4 corners
          const cx = turn === 1 || turn === 2 ? x + size - gap / 2 : x + gap / 2
          const cy = turn >= 2 ? y + size - gap / 2 : y + gap / 2

          context.fillStyle = random.pick(palette)
          context.beginPath()
          context.moveTo(cx, cy)
          context.arc(cx, cy, size - gap, (turn * Math.PI) / 2, ((turn + 1) * Math.PI) / 2)
          context.fill()
        }
      }
    }
  },
})
</script>

<div style="aspect-ratio: 297 / 210">
  <ClientOnly>
    <Sketch :sketch="poster" :settings="{ padding: 0 }" />
  </ClientOnly>
</div>

## Bleed

Printers trim the paper after printing, and the cut is never perfect. Bleed is extra drawing area around the page,
which gets cut off, so the colour reaches the edge:

```ts
createSketch(canvas, sketch, { dimensions: "A4", units: "mm", bleed: 3 })
```

With bleed, `width` and `height` include it, and `trimWidth`, `trimHeight` and `bleed` tell you where the page is.

## Converting units

`convert` turns a value from one unit into another:

```ts
import { convert } from "@canvascraft/core"

convert(21, "cm", "in") // 8.27
convert(1, "cm", "px", 300) // 118.1 pixels at 300 pixels per inch
```

## Pen plotters

Plotters draw lines, not pixels, so save your sketch as an SVG with `encoding: "image/svg+xml"`. The file keeps your
paper size and units. Plotters only follow strokes, so draw with `stroke()`, and turn any text into paths first
(Inkscape: Path > Object to Path). See [Save as SVG](./export#save-as-svg). For an animation, add
`recordFormat: "zip"` to record one SVG per frame.

Plotter software draws every path in full, as one line. It ignores fills, clipping, shadows, filters and blend modes,
even though they show up in a browser. Do those with geometry instead:

| Instead of                    | Use                                                        |
| ----------------------------- | ---------------------------------------------------------- |
| A fill                        | `geometry.hatchPolygon` to fill the shape with lines       |
| `clip()`                      | `geometry.clipPolylinesToBox` or `clipPolylinesToCircle`   |
| Shadows, filters, blend modes | Nothing: keep them for SVGs you look at, not ones you plot |

See [Shapes and paths](./shapes) for both helpers.
