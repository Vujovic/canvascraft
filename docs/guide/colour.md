# Colour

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
