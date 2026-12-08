# Animation

## Turn it on

Set `animate: true` and the render function runs on every frame. `time` counts the seconds since the start.

```ts
const spin = defineSketch({
  settings: { animate: true },
  sketch: () => {
    return ({ context, width, height, time }) => {
      context.clearRect(0, 0, width, height)
      context.translate(width / 2, height / 2)
      context.rotate(time)
      context.fillRect(-50, -50, 100, 100)
    }
  },
})
```

## Loops

Set a `duration` in seconds to make the animation loop. `playhead` then goes from 0 to 1 over each loop and starts
again.

Anything driven by `playhead` loops seamlessly, as long as it repeats a whole number of times per loop. For example,
`Math.sin(playhead * Math.PI * 2)` makes one full wave per loop, so the last frame flows into the first.

## Easing

Easing functions make motion speed up and slow down instead of moving at a constant speed. Combine one with
`pingPong`, which goes 0 → 1 → 0 over a loop, for a smooth back-and-forth:

```ts
import { easeInOutCubic, pingPong } from "@canvascraft/core"

const t = easeInOutCubic(pingPong(playhead)) // eased 0 → 1 → 0
```

This sketch puts both together. Each dot circles the centre once per loop and moves in and out with an eased
`pingPong`. Groups of dots start at different points of the loop, which makes the wave.

```ts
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
```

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

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="orbit" />
  </ClientOnly>
</div>

## Frame rate

Sketches run at 60 frames per second by default. Set `fps` to change it, for example `fps: 30`. `frame` is the current
frame number.

## Play and pause

Click a sketch and press Space to pause or play it. You can also:

- start paused with `playing: false`,
- stop at the end instead of looping with `loop: false`,
- call `play()`, `pause()` or `togglePlay()` from the props.
