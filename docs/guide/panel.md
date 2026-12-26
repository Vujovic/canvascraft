# Params panel

The params panel turns a sketch's [params](./params) into live controls. It reads the params you declared, builds a
control for each one, and adds undo, save, export and playback around them. It's plain DOM in its own package,
`@canvascraft/panel`, so it works in any page, and `@canvascraft/vue` and `@canvascraft/svelte` have it built in.

<script setup>
import { createRandom, defineSketch, param } from "@canvascraft/core"
import { SketchPanel } from "@canvascraft/vue"

const tiles = defineSketch({
  settings: { name: "tiles", background: "#10131c", animate: true, duration: 4 },
  params: {
    seed: param.seed(7),
    count: param.int(9, { min: 3, max: 20 }),
    size: param.number(0.8, { min: 0.2, max: 1, step: 0.01 }),
    shape: param.select("circle", ["circle", "square", "diamond"]),
    tint: param.color("#11edf8"),
    pulse: param.boolean(true),
    focus: param.vec2([0.3, 0.4], { min: 0, max: 1 }),
  },
  sketch: () => {
    return ({ context, width, height, playhead, params }) => {
      const random = createRandom(params.seed)
      const cell = Math.min(width, height) / params.count
      const columns = Math.ceil(width / cell)
      const rows = Math.ceil(height / cell)
      const [fx, fy] = [params.focus[0] * width, params.focus[1] * height]

      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const x = (column + 0.5) * cell
          const y = (row + 0.5) * cell
          const distance = Math.hypot(x - fx, y - fy) / Math.hypot(width, height)
          const wave = params.pulse ? 0.5 + 0.5 * Math.sin((playhead - distance) * Math.PI * 2) : 1
          const radius = (cell / 2) * params.size * (0.35 + 0.65 * wave) * (1 - distance * 0.8)

          context.globalAlpha = 0.35 + 0.65 * random.value()
          context.fillStyle = params.tint
          context.beginPath()
          if (params.shape === "circle") context.arc(x, y, radius, 0, Math.PI * 2)
          if (params.shape === "square") context.rect(x - radius, y - radius, radius * 2, radius * 2)
          if (params.shape === "diamond") {
            context.moveTo(x, y - radius)
            context.lineTo(x + radius, y)
            context.lineTo(x, y + radius)
            context.lineTo(x - radius, y)
          }
          context.fill()
        }
      }
      context.globalAlpha = 1
    }
  },
})
</script>

<div style="height: 560px">
  <ClientOnly>
    <Sketch :sketch="tiles" v-slot="controls">
      <SketchPanel :controls="controls" title="Tiles" :collapsed="false" />
    </Sketch>
  </ClientOnly>
</div>

Drag the dot in the **focus** pad, switch the **shape**, or press **Random** next to the seed. Every change redraws the
sketch, and you can undo it.

## Add it

### Plain JavaScript

```sh
pnpm add @canvascraft/core @canvascraft/panel
```

Pass the sketch's manager to `createPanel`:

```ts
import { createSketch } from "@canvascraft/core"
import { createPanel } from "@canvascraft/panel"
import tiles from "./tiles"

const manager = await createSketch(document.querySelector("canvas")!, tiles)
const panel = createPanel(manager, { title: "Tiles", collapsed: false })
```

The panel floats in the top-right corner of the canvas's parent and starts collapsed to a small **+** button, so it
stays out of the way until you need it. It works for every sketch: without params it only shows playback and export.
Call `panel.destroy()` to remove it.

| Option      | Default             | What it does                                                          |
| ----------- | ------------------- | --------------------------------------------------------------------- |
| `title`     | `"Controls"`        | The heading                                                           |
| `theme`     | `"auto"`            | `"light"`, `"dark"`, or `"auto"` to follow the page's colour scheme   |
| `collapsed` | `true`              | Start folded down to a small **+** button; click it to open the panel |
| `parent`    | The canvas's parent | The element the panel goes in                                         |
| `onError`   | `console.error`     | Gets what an export or recording started from the panel threw         |

The panel also has `collapse()` and `expand()`, and `collapsed` tells you which it is.

### Vue

`@canvascraft/vue` already includes the panel. Add `panel` to a `<Sketch>`:

```vue
<Sketch :sketch="tiles" panel />
```

Anything you put in the slot shows next to it. To change its options, leave out `panel` and put `SketchPanel` in the
slot yourself. It takes `title`, `theme` and `collapsed` like `createPanel`, and errors from its exports reach
`<Sketch>`'s `@error`:

```vue
<Sketch :sketch="tiles" v-slot="controls">
  <SketchPanel :controls="controls" title="Tiles" :collapsed="false"/>
</Sketch>
```

### Svelte

`@canvascraft/svelte` works the same way. Add `panel` to a `<Sketch>`:

```svelte
<Sketch sketch={tiles} panel />
```

Or leave out `panel` and put `SketchPanel` in the `children` snippet, with the same options. Its errors reach
`<Sketch>`'s `onerror`:

```svelte
<Sketch sketch={tiles}>
  {#snippet children(controls)}
    <SketchPanel {controls} title="Tiles" collapsed={false} />
  {/snippet}
</Sketch>
```

## Controls

Each param gets the control that fits its kind, labelled with its `label` or, without one, its name:

| Param                       | Control                                                                  |
| --------------------------- | ------------------------------------------------------------------------ |
| `param.number`, `param.int` | A slider and a number field; just the field without `min` and `max`      |
| `param.boolean`             | A switch                                                                 |
| `param.color`               | A colour swatch that opens a picker, and a text field for any CSS colour |
| `param.select`              | A dropdown                                                               |
| `param.seed`                | A number field and a **Random** button                                   |
| `param.vec2`                | A pad to drag the point, and `X` and `Y` fields                          |
| `param.text`                | A text field, or a larger box with `multiline: true`                     |

Values are checked like any other change: numbers stay inside `min` and `max`, and whole numbers are rounded. A whole
slider drag is one undo step.

## Playback

For an animated sketch, a row under the params has a play and pause button, a timeline you can drag, the frame you're
on, and a repeat toggle that turns `loop` off and on. Dragging the timeline holds the sketch still, and a playing sketch
plays on from where you let go.

Sketches with [audio](./audio) show the time in minutes and seconds instead of frames, and get a speaker button at the
end of the row. It opens a volume slider with a mute button.

## Settings

The **Settings** section below holds everything that isn't a param. It starts folded; click its heading to open it.

- The two arrows undo and redo your changes.
- **Save** keeps the current values, and **Load** brings them back later. The saved copy stays after you close the
  tab.
- **Reset** puts every param back to its starting value from the code.
- **Open** loads the params from a `.json` file saved next to an export, so you can pick up where that image left off.
  You can also drop the file straight onto the sketch, even while the panel is folded down.
- **Export frame** saves the current frame. Pick the format (PNG, JPEG, WebP or SVG) and the scale (1×, 2× or 4×) next
  to it.
- **Export animation** records the whole loop. Pick what to save (an MP4, a GIF, or a ZIP of PNGs, JPEGs, WebPs or SVGs)
  and the scale next to it. While it records, the button shows the progress; press it to cancel.
- **Theme** switches the panel between auto, light and dark, and picks an accent colour. The panel remembers it.

The keyboard icon next to the title lists the hotkeys the sketch uses, and the **−** next to it folds the panel down
to its **+** button.

When an export fails, or comes out different from what you asked for, a line at the bottom of the panel says why. You
see it even while the panel is folded down, and for hotkeys too. Click **×** to close it.

Each picker only changes the button next to it. The hotkeys keep using the sketch's
[export settings](./export#export-settings).

## Colours

The panel follows the page's light or dark mode. To change its colours for everyone, set any of these CSS custom
properties on the panel or on any element around it:

| Property            | What it colours                        |
| ------------------- | -------------------------------------- |
| `--cc-panel-bg`     | The background                         |
| `--cc-panel-fg`     | The text                               |
| `--cc-panel-muted`  | Secondary text, like the hotkeys       |
| `--cc-panel-border` | Borders and dividers                   |
| `--cc-panel-field`  | Inputs, selects and buttons            |
| `--cc-panel-accent` | Sliders, switches and other highlights |
| `--cc-panel-font`   | The font, as a `font` shorthand        |

```css
.my-sketch {
  --cc-panel-accent: #e63946;
  --cc-panel-font: 13px/1.6 "Inter", sans-serif;
}
```

Use `light-dark()` to give a property a different value in each mode:

```css
.my-sketch {
  --cc-panel-bg: light-dark(#fff8f0, #1d2d44);
}
```
