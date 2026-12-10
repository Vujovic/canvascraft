<script setup>
import along from "./vectors/along"
</script>

# Vectors and curves

Points are plain `[x, y]` arrays, and the `vec2` helpers work on them:

```ts
import { vec2 } from "@canvascraft/core"

vec2.add([1, 2], [3, 4]) // [4, 6]
vec2.rotate([1, 0], Math.PI / 2) // [0, 1]
```

They include `add`, `sub`, `scale`, `div`, `lerp`, `length`, `distance`, `normalize`, `setLength`, `limit`, `rotate`,
`angle` and `fromAngle`. `lengthSq` and `distanceSq` skip the square root, so they're faster when you only compare:
`vec2.distanceSq(a, b) < r * r`.

[See all vector helpers](/api/vec2)

## Curves

Four helpers find points on a curve, and the direction it's heading there. Use them to place shapes along a curve,
point them the way it goes, or offset copies of it to the side.

| Function                       | What it gives you                                                         |
| ------------------------------ | ------------------------------------------------------------------------- |
| `bezierPoint(a, b, c, d, t)`   | The point at `t` on a cubic Bézier from `a` to `d`, pulled by `b` and `c` |
| `bezierTangent(a, b, c, d, t)` | Which way that Bézier is heading at `t`                                   |
| `curvePoint(a, b, c, d, t)`    | The point at `t` on a smooth curve from `b` to `c`, through all four      |
| `curveTangent(a, b, c, d, t)`  | Which way that curve is heading at `t`                                    |

`t` runs from 0 at the start to 1 at the end. The Bézier is the same curve as `context.bezierCurveTo`, so you can pass
the points you already draw with:

```ts
import { geometry, vec2 } from "@canvascraft/core"

context.moveTo(...a)
context.bezierCurveTo(...b, ...c, ...d)

const [x, y] = geometry.bezierPoint(a, b, c, d, 0.5)
const heading = vec2.angle(geometry.bezierTangent(a, b, c, d, 0.5))
```

The other pair works one span at a time on the curve that `geometry.catmullRom` draws through a list of points. The
span runs from `b` to `c`, and `a` and `d` are the points on either side, which decide how it bends. To walk a whole
curve, step through the points four at a time.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="along" />
  </ClientOnly>
</div>

Above, seven points drift around a loop. Each line is the same curve moved sideways along its normal, which is the
tangent turned a quarter turn. The arrows ride the curve, turned by the tangent's angle:

```ts
const tangent = geometry.curveTangent(a, b, c, d, t)
const normal = vec2.rotate(vec2.normalize(tangent), Math.PI / 2)
const offset = vec2.add(geometry.curvePoint(a, b, c, d, t), vec2.scale(normal, 10))
```

That's also how you get parallel strokes for a pen plotter.

<<< ./vectors/along.ts
