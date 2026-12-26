# Svelte

`@canvascraft/svelte` puts sketches in Svelte 5 apps. It has the same pieces as the [Vue package](./vue): a
`<Sketch>` component, the params panel and `useSketch`.

```sh
pnpm add @canvascraft/core @canvascraft/svelte
```

## Show a sketch

The `Sketch` component takes a sketch made with `defineSketch` and fills its parent, so give the parent a size:

```svelte
<script lang="ts">
  import { Sketch } from "@canvascraft/svelte"
  import circles from "./sketches/circles"
</script>

<div style="height: 400px">
  <Sketch sketch={circles} />
</div>
```

Settings passed with `settings` are merged over the sketch's own, so you can change one without touching the sketch,
for example <code v-pre>settings={{ fps: 30 }}</code>. A new `sketch` reloads it, and new settings update it in place.

The sketch is only created in the browser, so the component is safe in SvelteKit pages that render on the server.

## Params

For a sketch with [params](./params), the `children` snippet gives you the values and a way to change them:

```svelte
<Sketch sketch={grid}>
  {#snippet children({ params, setParams })}
    <button onclick={() => setParams({ seed: params.seed + 1 })}>New seed</button>
  {/snippet}
</Sketch>
```

`setParams` checks values the same way as `manager.params.set`.

## Params panel

Add `panel` and the sketch gets a floating panel with a control for each param, plus undo, save, playback and export:

```svelte
<Sketch sketch={orbit} panel />
```

This sketch has three params, `count`, `spread` and `hue`. Click the **+** in its corner to open the panel:

<script setup>
import { defineSketch, param } from "@canvascraft/core"
import { Sketch } from "@canvascraft/vue"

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

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="orbit" panel />
  </ClientOnly>
</div>

The [Params panel](./panel) page covers its controls, options and colours.

## Events

`<Sketch>` takes callbacks instead of events. `onready` gets the manager each time a sketch has loaded, and `onerror`
gets what went wrong while loading, updating or exporting, also from a hotkey or the panel:

```svelte
<Sketch sketch={orbit} panel onerror={(error) => console.error(error)} />
```

## Build your own

To make your own controls, use what the snippet gives you: `params`, `setParams()` and `resetParams()`, `state` (with
`playing`, `frame`, `playhead` and more), `play()`, `pause()`, `togglePlay()`, `seek(time)`, `exportFrame()`,
`record()`, and `history` with `undo()`, `redo()`, `save()` and `revert()`.

```svelte
<Sketch sketch={orbit}>
  {#snippet children({ state, togglePlay })}
    <button onclick={togglePlay}>{state.playing ? "Pause" : "Play"}</button>
  {/snippet}
</Sketch>
```

## useSketch

To render the canvas yourself, call `useSketch` while your component starts. It takes getters, so Svelte can follow
the values, and returns the same controls as the snippet:

```svelte
<script lang="ts">
  import { useSketch } from "@canvascraft/svelte"
  import circles from "./sketches/circles"

  let canvas = $state<HTMLCanvasElement>()
  const sketch = useSketch(
    () => canvas,
    () => circles,
  )
</script>

<div style="height: 400px">
  <canvas bind:this={canvas}></canvas>
</div>
<button onclick={sketch.togglePlay}>{sketch.state.playing ? "Pause" : "Play"}</button>
```

Read `sketch.manager` and `sketch.error` from the object. Destructured, they stop updating.

## Redraw on your own state

Params redraw the sketch by themselves. A still sketch that reads other state, like the value of your own slider, needs
to be told to redraw: keep the manager from `onready`, and call `render()` in an `$effect` that reads the value.

```svelte
<script lang="ts">
  import { defineSketch } from "@canvascraft/core"
  import { Sketch } from "@canvascraft/svelte"

  import type { SketchManager } from "@canvascraft/core"

  let hue = $state(200)
  let manager = $state.raw<SketchManager>()

  const rings = defineSketch({
    settings: { background: "#1d2d44" },
    sketch: () => {
      return ({ context, width, height }) => {
        const size = Math.min(width, height)
        context.lineWidth = size * 0.02

        for (let i = 1; i <= 12; i++) {
          context.strokeStyle = `hsl(${hue + i * 8} 70% ${40 + i * 3}%)`
          context.beginPath()
          context.arc(width / 2, height / 2, (size * 0.45 * i) / 12, 0, Math.PI * 2)
          context.stroke()
        }
      }
    },
  })

  $effect(() => {
    void hue
    manager?.render()
  })
</script>

<input type="range" min="0" max="360" bind:value={hue} />
<div style="height: 400px">
  <Sketch sketch={rings} onready={(created) => (manager = created)} />
</div>
```

This is where Svelte differs from Vue: the render runs outside Svelte's effects, so reading `hue` there doesn't redraw
by itself. An animated sketch doesn't need any of this, since it reads the latest value every frame.
