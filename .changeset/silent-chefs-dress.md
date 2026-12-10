---
"@canvascraft/core": minor
---

New helpers for neighbours, vectors and curves:

- `createSpatialHash(size)` and `createQuadtree(box)` find the items near a point fast, and the quadtree also finds the
  single nearest one.
- `vec2` gets `div`, `setLength`, `limit`, `lengthSq` and `distanceSq`.
- `lerpAngle(a, b, t)` interpolates angles the short way round.
- `geometry` gets `bezierPoint` and `bezierTangent` for cubic Béziers, and `curvePoint` and `curveTangent` for one span
  of the Catmull–Rom curve `catmullRom` draws.

The docs have a new Maths group: the Helpers page is split into Numbers and easing, Vectors and curves (with a Curves
demo) and Shapes and paths, plus a new Finding neighbours page. Colour moves to its own page.
