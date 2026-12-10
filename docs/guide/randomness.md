# Randomness and noise

## Seeds

`createRandom(seed)` gives you a random generator. The same seed always gives the same numbers, so a sketch looks the
same every time it runs, and a result you like can be made again.

```ts
import { createRandom } from "@canvascraft/core"

const random = createRandom("hello")
random.range(0, 100) // the same number every time
```

Without a seed, a random one is picked. Read it back from `random.seed` to keep a result you like.

## Random values

These are the ones you'll use most:

| Method                        | Gives                                                 |
| ----------------------------- | ----------------------------------------------------- |
| `random.range(min, max)`      | A number between `min` and `max`                      |
| `random.rangeFloor(min, max)` | A whole number from `min` up to, not including, `max` |
| `random.chance(0.3)`          | `true` 30% of the time                                |
| `random.pick(items)`          | One item from an array                                |
| `random.shuffle(items)`       | A shuffled copy of an array                           |
| `random.gaussian(mean, std)`  | A number that's usually close to `mean`               |
| `random.insideCircle(radius)` | A point `[x, y]` inside a circle                      |

[See all random methods](/api/Random)

## Noise

Random values jump around. Noise is random too, but smooth: nearby inputs give nearby outputs, which looks natural.
`random.noise2D(x, y)` gives a value from -1 to 1 for any point.

```ts
const value = random.noise2D(x / 300, y / 300)
```

Dividing the position sets the scale: a bigger number gives larger, calmer shapes, and a smaller one busier detail.

## Animated noise

`random.loopNoise(x, y, playhead)` is 2D noise that changes over time and loops seamlessly with `playhead`. This
sketch turns a grid of lines to follow it, which makes a flowing field:

```ts
import { createRandom, defineSketch } from "@canvascraft/core"

const field = defineSketch({
  settings: { background: "#1d2d44", animate: true, duration: 6 },
  sketch: () => {
    const random = createRandom("field")
    const spacing = 24

    return ({ context, width, height, playhead }) => {
      context.lineWidth = 3
      context.lineCap = "round"

      for (let y = spacing / 2; y < height; y += spacing) {
        for (let x = spacing / 2; x < width; x += spacing) {
          const n = random.loopNoise(x / 300, y / 300, playhead) // -1 to 1
          const dx = Math.cos(n * Math.PI) * spacing * 0.4
          const dy = Math.sin(n * Math.PI) * spacing * 0.4

          context.strokeStyle = `hsl(${190 + n * 60} 70% 65%)`
          context.beginPath()
          context.moveTo(x - dx, y - dy)
          context.lineTo(x + dx, y + dy)
          context.stroke()
        }
      }
    }
  },
})
```

<script setup>
import { createRandom, defineSketch } from "@canvascraft/core"

import flow from "./randomness/flow"

const field = defineSketch({
  settings: { background: "#1d2d44", animate: true, duration: 6 },
  sketch: () => {
    const random = createRandom("field")
    const spacing = 24

    return ({ context, width, height, playhead }) => {
      context.lineWidth = 3
      context.lineCap = "round"

      for (let y = spacing / 2; y < height; y += spacing) {
        for (let x = spacing / 2; x < width; x += spacing) {
          const n = random.loopNoise(x / 300, y / 300, playhead) // -1 to 1
          const dx = Math.cos(n * Math.PI) * spacing * 0.4
          const dy = Math.sin(n * Math.PI) * spacing * 0.4

          context.strokeStyle = `hsl(${190 + n * 60} 70% 65%)`
          context.beginPath()
          context.moveTo(x - dx, y - dy)
          context.lineTo(x + dx, y + dy)
          context.stroke()
        }
      }
    }
  },
})
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="field" />
  </ClientOnly>
</div>

## Fractal noise

Plain noise is smooth everywhere, which can look soft. Fractal noise adds several layers, each finer and fainter than
the last, for the rough detail of hills, clouds and coastlines:

```ts
const height = random.fbm2D(x, y, { frequency: 0.003, octaves: 5 })
```

`octaves` is how many layers there are, and `frequency` sets the scale of the first one, like dividing the position
above. `fbm3D` adds a third axis, which you can use for time.

## Curl noise

`random.curl2D(x, y)` gives a direction `[dx, dy]` instead of a value. The directions swirl around each other without
ever bunching up, so lines that follow them flow like smoke or water:

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="flow" />
  </ClientOnly>
</div>

Each line above starts at a point from `poissonDisk` and takes 30 small steps along the curl:

```ts
const [dx, dy] = random.curl2D(x, y, 0, 0.004)
const length = Math.hypot(dx, dy) || 1
x += (dx / length) * 2
y += (dy / length) * 2
```

The third argument is `z`: change it over time to animate the flow. The fourth is the frequency.

<<< ./randomness/flow.ts

## Forks

When one sketch makes random choices in several places, adding a call in one place shifts every value after it. A fork
is a separate generator that only depends on the seed and its name, so the parts don't affect each other:

```ts
const colors = random.fork("colors")
const positions = random.fork("positions")
```
