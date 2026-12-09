# Helpers

canvascraft comes with small helpers for the maths, colour and geometry that creative coding art needs. They have no
dependencies, and your editor shows the docs and an example for each one.

This sketch uses a few of them together. `poissonDisk` scatters points evenly, noise sets each dot's size, and
`color.gradient` picks its colour:

```ts
import { color, createRandom, defineSketch, mapRange, poissonDisk } from "@canvascraft/core"

const scatter = defineSketch({
  settings: { background: "#1d2d44" },
  sketch: () => {
    const random = createRandom("scatter")
    const stops = ["#2a9d8f", "#e9c46a", "#f4a261", "#e63946"]
    let points: [number, number][] = []

    return {
      resize: ({ width, height }) => {
        points = poissonDisk({ width, height, minDistance: 16, random: random.value })
      },
      render: ({ context }) => {
        for (const [x, y] of points) {
          const t = mapRange(random.noise2D(x / 250, y / 250), -1, 1, 0, 1)
          context.fillStyle = color.toCss(color.gradient(stops, t))
          context.beginPath()
          context.arc(x, y, 1 + t * 6, 0, Math.PI * 2)
          context.fill()
        }
      },
    }
  },
})
```

<script setup>
import { color, createRandom, defineSketch, mapRange, poissonDisk } from "@canvascraft/core"

const scatter = defineSketch({
  settings: { background: "#1d2d44" },
  sketch: () => {
    const random = createRandom("scatter")
    const stops = ["#2a9d8f", "#e9c46a", "#f4a261", "#e63946"]
    let points = []

    return {
      resize: ({ width, height }) => {
        points = poissonDisk({ width, height, minDistance: 16, random: random.value })
      },
      render: ({ context }) => {
        for (const [x, y] of points) {
          const t = mapRange(random.noise2D(x / 250, y / 250), -1, 1, 0, 1)
          context.fillStyle = color.toCss(color.gradient(stops, t))
          context.beginPath()
          context.arc(x, y, 1 + t * 6, 0, Math.PI * 2)
          context.fill()
        }
      },
    }
  },
})
</script>

<div style="height: 360px">
  <ClientOnly>
    <Sketch :sketch="scatter" />
  </ClientOnly>
</div>

## Maths

```ts
import { clamp, lerp, mapRange } from "@canvascraft/core"
```

| Function                                        | What it does                                      |
| ----------------------------------------------- | ------------------------------------------------- |
| `lerp(a, b, t)`                                 | Goes from `a` to `b` as `t` goes from 0 to 1      |
| `inverseLerp(a, b, value)`                      | Where `value` sits between `a` and `b`, as 0 to 1 |
| `mapRange(value, inMin, inMax, outMin, outMax)` | Moves a value from one range to another           |
| `clamp(value, min, max)`                        | Keeps a value between `min` and `max`             |
| `smoothstep(edge0, edge1, x)`                   | A smooth step from 0 to 1                         |
| `fract(x)`, `mod(x, n)`, `wrap(x, min, max)`    | Wrap values around                                |
| `pingPong(t)`                                   | Goes 0 → 1 → 0 as `t` goes from 0 to 1            |
| `linspace(count)`                               | `count` evenly spaced numbers from 0 up to 1      |
| `degToRad(degrees)`, `radToDeg(radians)`        | Convert angles                                    |

[See all functions](/api/#functions)

## Easing

`linear`, plus `easeIn`, `easeOut` and `easeInOut` versions of `Quad`, `Cubic`, `Quart`, `Quint`, `Sine`, `Expo`,
`Circ` and `Back`, for example `easeInOutCubic(t)`. Each takes a value from 0 to 1 and returns an eased one. See
[Animation](./animation#easing) for how to use them.

## Sampling

```ts
import { grid, poissonDisk } from "@canvascraft/core"

grid(10) // 100 points [u, v] from 0 to 1, at the centres of a 10 × 10 grid
poissonDisk({ width, height, minDistance: 20, random: random.value }) // even, natural-looking scatter
```

Pass `random.value` from a seeded generator to `poissonDisk` to get the same points every time.

To join points into triangles, split the canvas into cells around them, or spread them out more evenly, see
[Triangles and cells](./meshes).

## Vectors

Points are plain `[x, y]` arrays, and the `vec2` helpers work on them:

```ts
import { vec2 } from "@canvascraft/core"

vec2.add([1, 2], [3, 4]) // [4, 6]
vec2.rotate([1, 0], Math.PI / 2) // [0, 1]
```

They include `add`, `sub`, `scale`, `lerp`, `length`, `distance`, `normalize`, `rotate`, `angle` and `fromAngle`.

## Colour

The `color` helpers read any CSS colour and return `[r, g, b, a]`. Use `color.toCss()` to turn the result back into a
string for the canvas:

```ts
import { color } from "@canvascraft/core"

color.toCss(color.mix("tomato", "#264653", 0.3)) // 30% of the way from tomato to dark teal
color.scale(["#264653", "#e9c46a"], 5).map(color.toCss) // a 5-colour palette
```

| Function                     | What it does                                  |
| ---------------------------- | --------------------------------------------- |
| `mix(a, b, t)`               | A colour between `a` and `b`                  |
| `gradient(stops, t)`         | A colour along several stops                  |
| `scale(stops, count)`        | `count` evenly spaced colours along the stops |
| `adjust(color, { l, c, h })` | Shifts lightness, chroma or hue (in OKLCH)    |
| `withAlpha(color, alpha)`    | The same colour with a new opacity            |
| `toHex`, `toHsl`, `toOklch`  | Convert to other formats                      |
| `contrastRatio(a, b)`        | How readable `a` is on `b`                    |

[See all colour helpers](/api/color)

## Geometry

The `geometry` helpers work on paths: arrays of `[x, y]` points.

```ts
import { geometry } from "@canvascraft/core"

geometry.chaikin(path, 3) // a smoothed copy of the path
geometry.hatchPolygon(triangle, Math.PI / 4, 6) // lines that fill the triangle, 6 apart
```

| Function                                                | What it does                      |
| ------------------------------------------------------- | --------------------------------- |
| `chaikin(path, iterations)`, `catmullRom(points)`       | Smooth a path                     |
| `resample(path, spacing)`                               | Evenly spaced points along a path |
| `hatchPolygon(shape, angle, spacing)`                   | Fill a shape with parallel lines  |
| `clipPolylinesToBox`, `clipPolylinesToCircle`           | Cut lines to a box or a circle    |
| `bounds`, `pathLength`, `polygonArea`, `pointInPolygon` | Measure paths                     |

[See all geometry helpers](/api/geometry)
