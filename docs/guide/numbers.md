# Numbers and easing

Plain functions on numbers, for moving values between ranges, keeping them in bounds and shaping
animation.

## Numbers

```ts
import { clamp, lerp, mapRange } from "@canvascraft/core"
```

| Function                                        | What it does                                       |
| ----------------------------------------------- | -------------------------------------------------- |
| `lerp(a, b, t)`                                 | Goes from `a` to `b` as `t` goes from 0 to 1       |
| `inverseLerp(a, b, value)`                      | Where `value` sits between `a` and `b`, as 0 to 1  |
| `mapRange(value, inMin, inMax, outMin, outMax)` | Moves a value from one range to another            |
| `clamp(value, min, max)`                        | Keeps a value between `min` and `max`              |
| `smoothstep(edge0, edge1, x)`                   | A smooth step from 0 to 1                          |
| `fract(x)`, `mod(x, n)`, `wrap(x, min, max)`    | Wrap values around                                 |
| `pingPong(t)`                                   | Goes 0 → 1 → 0 as `t` goes from 0 to 1             |
| `linspace(count)`                               | `count` evenly spaced numbers from 0 up to 1       |
| `lerpAngle(a, b, t)`                            | Like `lerp` for angles, taking the short way round |
| `degToRad(degrees)`, `radToDeg(radians)`        | Convert angles                                     |

[See all functions](/api/#functions)

## Easing

`linear`, plus `easeIn`, `easeOut` and `easeInOut` versions of `Quad`, `Cubic`, `Quart`, `Quint`, `Sine`, `Expo`,
`Circ` and `Back`, for example `easeInOutCubic(t)`. Each takes a value from 0 to 1 and returns an eased one. See
[Animation](./animation#easing) for how to use them.
