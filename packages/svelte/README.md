# @canvascraft/svelte

Svelte 5 components for [`@canvascraft/core`](https://www.npmjs.com/package/@canvascraft/core). Show a sketch with one
component, add a panel to tweak its params, or drive your own canvas with `useSketch`.

**[Svelte guide](https://canvascraft.njegos.dev/guide/svelte)** · **[Documentation](https://canvascraft.njegos.dev)** ·
**[Examples](https://canvascraft.njegos.dev/examples/)**

```sh
pnpm add @canvascraft/core @canvascraft/svelte
```

Requires Svelte 5. Sketches, settings and helpers come from `@canvascraft/core`.

## Usage

```ts
// sketches/orbit.ts
import { defineSketch } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 4 },
  sketch: () => {
    return ({ context, width, height, playhead }) => {
      const angle = playhead * Math.PI * 2
      context.fillStyle = "#7dd3fc"
      context.beginPath()
      context.arc(width / 2 + Math.cos(angle) * 100, height / 2 + Math.sin(angle) * 100, 20, 0, Math.PI * 2)
      context.fill()
    }
  },
})
```

```svelte
<script lang="ts">
  import { Sketch } from "@canvascraft/svelte"
  import orbit from "./sketches/orbit"
</script>

<div style="height: 100vh">
  <Sketch sketch={orbit} panel />
</div>
```

`<Sketch>` fills its parent, so give the parent a height. `panel` adds a floating panel with a control for each param,
undo, save and reset, play and pause, and export and record buttons.

## What's included

- **`<Sketch>`** runs a sketch, reloads it when you pass a new one, and makes a fresh canvas when the context changes.
  `onready` and `onerror` tell you when it has loaded and when something went wrong.
- **`<SketchPanel>`** is the panel on its own, for when you want to set its title, theme or start it open. It wraps
  [`@canvascraft/panel`](https://www.npmjs.com/package/@canvascraft/panel), which comes with this package. Or build
  your own UI from the controls in the `children` snippet.
- **`useSketch`** drives a canvas you render yourself, for your own components.
- **Params:** the snippet gives you typed `params`, `setParams`, `resetParams` and `history`, for your own inputs, and
  the running `manager` for plain-JS helpers.
- **SSR safe:** sketches are only created in the browser, so it works in SvelteKit pages.

The [Svelte guide](https://canvascraft.njegos.dev/guide/svelte) covers each of these with examples.

## License

MIT
