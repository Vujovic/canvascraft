<script setup>
import cells from "./meshes/cells"
import relaxing from "./meshes/relax"
import triangles from "./meshes/triangles"
</script>

# Triangles and cells

A handful of scattered points can become a whole picture. Join them into triangles and you get a low-poly mesh. Give
each point the space around it and you get cells like a giraffe's coat, cracked mud or stained glass. canvascraft has
three helpers for this:

| Function                         | What it gives you                                        |
| -------------------------------- | -------------------------------------------------------- |
| `delaunay(points)`               | Triangles joining the points, plus edges and neighbours  |
| `voronoi(points, box)`           | One cell per point: the area closer to it than any other |
| `relax(points, box, iterations)` | The same points, spread out more evenly                  |

They work with any list of `[x, y]` points, and pair well with [`poissonDisk`](./helpers#sampling).

## Delaunay triangulation

There are many ways to join points into triangles. The Delaunay way picks the one where no point sits inside any
triangle's circumcircle, the circle through its three corners. In practice that means it avoids long, thin slivers
wherever it can, so the mesh looks even and tidy.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="triangles" />
  </ClientOnly>
</div>

```ts
import { delaunay } from "@canvascraft/core"

const mesh = delaunay(points)
mesh.triangles // [[0, 4, 1], [1, 4, 7], …]
```

Each triangle is three **indices** into `points`, not copies of the points. That keeps the result small, and it lets
you keep anything else about a point, like a colour or a size, in a matching array:

```ts
const sizes = points.map(() => random.range(2, 6))

for (const [a, b, c] of mesh.triangles) {
  const average = (sizes[a]! + sizes[b]! + sizes[c]!) / 3
}
```

The result has a few more things:

| Field          | What it is                                                                    |
| -------------- | ----------------------------------------------------------------------------- |
| `triangles`    | `[a, b, c]` index triples, all wound clockwise on the canvas                  |
| `edges`        | Every edge once as `[a, b]`. Draw these for a wireframe with no doubled lines |
| `hull`         | The outer boundary, in order. Draw it as a closed path for the outline        |
| `neighbors(i)` | The points joined to point `i` by an edge                                     |

`neighbors` is handy whenever points need to know about each other: growing patterns that spread from point to point,
springs between particles, or a colour that blends with the points around it.

<<< ./meshes/triangles.ts

## Voronoi cells

A Voronoi diagram gives every point a cell: all the space that's closer to that point than to any other. Each border
runs halfway between two neighbouring points, so the cells fit together with no gaps or overlaps.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="cells" />
  </ClientOnly>
</div>

```ts
import { voronoi } from "@canvascraft/core"

const cells = voronoi(points, box)
cells[3] // the polygon around points[3], as [x, y] points
```

`box` is the area to fill, as `[[0, 0], [width, height]]` for the whole canvas. Cells at the edge are cut off at the
box, so every cell is a closed polygon you can fill, stroke or [hatch](./helpers#geometry).

The cells and the triangles are two views of the same thing: two points are Delaunay neighbours exactly when their
cells share a border. That's how `voronoi` works under the hood, and it's why the sketch above can draw both. If you
already have the mesh, pass it in so the points aren't triangulated twice:

```ts
const mesh = delaunay(points)
const cells = voronoi(points, box, mesh)
```

<<< ./meshes/cells.ts

## Relaxing points

Plain random points clump together and leave holes. `relax` moves every point to the centre of its own cell, which
nudges crowded points apart and pulls lonely ones into the gaps. Each pass evens things out a little more. This is
called Lloyd relaxation.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="relaxing" />
  </ClientOnly>
</div>

```ts
import { relax } from "@canvascraft/core"

const even = relax(points, box, 3)
```

| Passes | Looks like                                              |
| ------ | ------------------------------------------------------- |
| 1 to 2 | Clumps softened, still clearly random                   |
| 3 to 5 | Even, natural spacing, close to `poissonDisk`           |
| 10+    | Nearly regular, like a honeycomb or the cells of a leaf |

`relax` returns new points in the same order and leaves yours untouched. Unlike `poissonDisk`, it lets you choose
exactly how many points you get, and you can relax any points you already have, like ones placed by hand or by noise.

<<< ./meshes/relax.ts

## Good to know

- **Same result every time.** These helpers have no randomness of their own. Feed them points from a seeded
  [`createRandom`](./randomness) and the picture is the same on every reload.
- **Speed.** `delaunay` handles 50,000 points in well under a second, so recomputing every frame is fine for a few
  thousand moving points. `voronoi` and `relax` build on it and take a little longer.
- **Odd input.** Repeated points are skipped: a later copy gets no triangles and an empty cell. Points all on one line
  give no triangles, and `hull` then lists them end to end.
