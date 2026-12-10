# Shapes and paths

Helpers for placing points and working with lines and shapes.

## Sampling

```ts
import { grid, poissonDisk } from "@canvascraft/core"

grid(10) // 100 points [u, v] from 0 to 1, at the centres of a 10 × 10 grid
poissonDisk({ width, height, minDistance: 20, random: random.value }) // even, natural-looking scatter
```

Pass `random.value` from a seeded generator to `poissonDisk` to get the same points every time.

To join points into triangles, split the canvas into cells around them, or spread them out more evenly, see
[Triangles and cells](./meshes). To find the points near another point, see
[Finding neighbours](./neighbours).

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
