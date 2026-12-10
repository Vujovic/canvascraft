# @canvascraft/panel

A live params panel for [`@canvascraft/core`](https://www.npmjs.com/package/@canvascraft/core) sketches. It builds a
control for each param, with undo, save, playback, export and the hotkeys around them. Plain DOM, so it works in any
page, with or without a framework.

**[Panel guide](https://canvascraft.njegos.dev/guide/panel)** · **[Documentation](https://canvascraft.njegos.dev)** ·
**[Examples](https://canvascraft.njegos.dev/examples/)**

```sh
pnpm add @canvascraft/core @canvascraft/panel
```

Using Vue? `@canvascraft/vue` already includes it: add `panel` to a `<Sketch>`.

## Usage

```ts
import { createSketch, defineSketch, param } from "@canvascraft/core"
import { createPanel } from "@canvascraft/panel"

const dots = defineSketch({
  settings: { background: "#10131c" },
  params: {
    count: param.int(12, { min: 3, max: 40 }),
    tint: param.color("#11edf8"),
  },
  sketch: () => {
    return ({ context, width, height, params }) => {
      context.fillStyle = params.tint
      for (let i = 0; i < params.count; i++) {
        const x = ((i + 0.5) / params.count) * width
        context.beginPath()
        context.arc(x, height / 2, width / params.count / 3, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})

const manager = await createSketch(document.querySelector("canvas")!, dots)
createPanel(manager, { title: "Dots", collapsed: false })
```

The panel floats in the top-right corner of the canvas's parent. Options: `title`, `theme` (`"auto"`, `"light"` or
`"dark"`), `collapsed`, `parent` and `onError`. Colours can be changed with `--cc-panel-*` CSS custom properties.

The [panel guide](https://canvascraft.njegos.dev/guide/panel) covers every control, option and colour.

## License

MIT
