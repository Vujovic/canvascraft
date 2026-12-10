<script setup>
import connections from "./neighbours/connections"
import nearest from "./neighbours/nearest"
</script>

# Finding neighbours

Lots of sketches ask the same question over and over: what's close to this point? Particles that link up when they
drift near each other, boids that steer away from their neighbours, a brush that only touches the dots under the
pointer. Checking every point against every other point works for a few hundred, then grinds to a halt. These two
helpers answer the question fast:

| Function                  | Good for                                                                   |
| ------------------------- | -------------------------------------------------------------------------- |
| `createSpatialHash(size)` | Lots of moving items, always searched with about the same radius           |
| `createQuadtree(box)`     | Uneven, clustered points, searches of any size, and the single nearest one |

Both store any item you like at a position, so you can keep points, particles or whole objects in them.

## Spatial hash

A spatial hash lays an invisible grid over the canvas and drops each item into the square it lands in. To find what's
near a point, it only looks in the squares around it, so it skips almost everything else.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="connections" />
  </ClientOnly>
</div>

```ts
import { createSpatialHash } from "@canvascraft/core"

const hash = createSpatialHash<Particle>(70)
hash.insert(particle.position, particle)
hash.query(particle.position, 70) // particles within 70 of this one
```

Pick a square size close to the radius you search with. Much smaller and a search visits lots of squares, much larger
and each square holds too many items to check.

The hash copies each position when you insert it, so it doesn't notice when items move. For moving things, empty it
and fill it again at the start of every frame. That's cheap, and it's what the sketch above does with 220 particles:

```ts
hash.clear()
for (const particle of particles) hash.insert(particle.position, particle)
```

`query` also returns the item you search around, so skip it when you only want the others.

<<< ./neighbours/connections.ts

## Quadtree

A quadtree starts with one box around everything. When a box gets crowded, it splits into four smaller boxes, and
those split again where it's still crowded. Busy areas end up with tiny boxes and empty areas stay as big ones, so it
copes well when points bunch together.

<div style="height: 400px">
  <ClientOnly>
    <Sketch :sketch="nearest" />
  </ClientOnly>
</div>

```ts
import { createQuadtree } from "@canvascraft/core"

const tree = createQuadtree<Point>([
  [0, 0],
  [width, height],
])
for (const point of points) tree.insert(point, point)

tree.query(pointer, 90) // points within 90 of the pointer
tree.nearest(pointer) // the closest point, or undefined
```

Move your pointer over the sketch: the blue dots come from `query` and the green one from `nearest`. You give the tree
its box up front, and anything inserted outside it is skipped (`insert` returns `false`).

`nearest(position, maxDistance)` finds the single closest item, and gives up past `maxDistance` if you pass one. A
point that's already in the tree is its own nearest neighbour, so to find the closest _other_ point, call `nearest`
before you insert it. That's also how you grow a pattern point by point, each one joining the closest one already
placed.

<<< ./neighbours/nearest.ts

## Which one?

|                       | Spatial hash                    | Quadtree                        |
| --------------------- | ------------------------------- | ------------------------------- |
| Set up with           | A square size                   | A box around everything         |
| Search radius         | Best when it's always the same  | Any size                        |
| Clustered points      | Crowded squares slow it down    | Handles them well               |
| Points off the canvas | Fine, the grid has no edge      | Skipped                         |
| Nearest item          | No                              | `nearest()`                     |
| Moving items          | `clear()` and insert each frame | `clear()` and insert each frame |

If you're not sure, start with the quadtree. Reach for the hash when you have many particles that all look the same
distance around them.

## Good to know

- **Both shapes.** Each has `query(center, radius)` for a circle and `queryBox(box)` for a rectangle. Items exactly on
  the edge count as inside.
- **No order.** Results come back in no particular order. Sort them if you need the closest first.
- **Pairs with the rest.** For points that stay put, [`delaunay`](./meshes) already knows each point's neighbours. These
  helpers are for when points move, or when you search around positions that aren't points at all, like the pointer.
