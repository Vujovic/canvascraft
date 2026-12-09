import { describe, expect, it } from "vitest"

import { delaunay, relax, voronoi } from "./delaunay"
import { pointInPolygon, polygonArea } from "./geometry"
import { createRandom } from "./random"
import { grid, poissonDisk } from "./sampling"

import type { Box } from "./geometry"
import type { Vec2 } from "./vec2"

const cross = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

function expectValid(points: readonly Vec2[]) {
  const { triangles, hull } = delaunay(points)
  const distinct = new Set(points.map(([x, y]) => `${x},${y}`)).size
  expect(triangles).toHaveLength(2 * distinct - hull.length - 2)

  for (const [a, b, c] of triangles) expect(cross(points[a]!, points[b]!, points[c]!)).toBeGreaterThan(0)

  for (let i = 0; i < hull.length; i++) {
    const a = points[hull[i]!]!
    const b = points[hull[(i + 1) % hull.length]!]!
    for (const p of points) expect(cross(a, b, p)).toBeGreaterThanOrEqual(-1e-9)
  }

  for (const [a, b, c] of triangles) {
    const [ax, ay] = points[a]!
    const [bx, by] = points[b]!
    const [cx, cy] = points[c]!
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    const ux = ((ax ** 2 + ay ** 2) * (by - cy) + (bx ** 2 + by ** 2) * (cy - ay) + (cx ** 2 + cy ** 2) * (ay - by)) / d
    const uy = ((ax ** 2 + ay ** 2) * (cx - bx) + (bx ** 2 + by ** 2) * (ax - cx) + (cx ** 2 + cy ** 2) * (bx - ax)) / d
    const r = Math.hypot(ax - ux, ay - uy)
    for (const [x, y] of points) expect(Math.hypot(x - ux, y - uy)).toBeGreaterThan(r - 1e-6 * r)
  }
}

describe("delaunay", () => {
  it("splits a square into two triangles", () => {
    const { triangles, hull } = delaunay([
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ])
    expect(triangles).toHaveLength(2)
    expect([...hull].sort()).toEqual([0, 1, 2, 3])
  })

  it("triangulates random points with empty circumcircles", () => {
    const random = createRandom("delaunay")
    expectValid(Array.from({ length: 300 }, () => [random.range(0, 100), random.range(0, 100)] as Vec2))
  })

  it("triangulates Poisson-disk points", () => {
    expectValid(poissonDisk({ width: 200, height: 120, minDistance: 10, random: createRandom("poisson").value }))
  })

  it("handles a grid, where many points share a circle", () => {
    expectValid(grid(12, 9).map(([u, v]) => [u * 120, v * 90] as Vec2))
  })

  it("handles points on a circle", () => {
    expectValid(Array.from({ length: 64 }, (_, i) => [Math.cos(i / 10) * 50, Math.sin(i / 10) * 50] as Vec2))
  })

  it("skips duplicate points", () => {
    const { triangles } = delaunay([
      [0, 0],
      [10, 0],
      [0, 10],
      [10, 0],
      [0, 0],
    ])
    expect(triangles).toHaveLength(1)
  })

  it("gives no triangles for collinear points, and the hull runs end to end", () => {
    const result = delaunay([
      [2, 2],
      [0, 0],
      [3, 3],
      [1, 1],
    ])
    expect(result.triangles).toEqual([])
    expect([
      [1, 3, 0, 2],
      [2, 0, 3, 1],
    ]).toContainEqual(result.hull)
  })

  it("gives no triangles for fewer than three points", () => {
    expect(delaunay([]).triangles).toEqual([])
    expect(delaunay([[5, 5]]).hull).toEqual([0])
    expect(
      delaunay([
        [0, 0],
        [1, 0],
      ]).triangles,
    ).toEqual([])
  })

  it("lists every edge once", () => {
    const random = createRandom("edges")
    const points = Array.from({ length: 200 }, () => [random.range(0, 100), random.range(0, 100)] as Vec2)
    const { triangles, hull, edges } = delaunay(points)
    expect(edges).toHaveLength(points.length + triangles.length - 1)
    const keys = edges.map(([a, b]) => (a < b ? `${a}-${b}` : `${b}-${a}`))
    expect(new Set(keys).size).toBe(edges.length)
    for (const [a, b, c] of triangles) {
      for (const [p, q] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const)
        expect(keys).toContain(p < q ? `${p}-${q}` : `${q}-${p}`)
    }
    expect(hull.length).toBeGreaterThan(2)
  })

  it("finds each point's neighbours", () => {
    const points: Vec2[] = [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [5, 5],
    ]
    const mesh = delaunay(points)
    expect([...mesh.neighbors(4)].sort()).toEqual([0, 1, 2, 3])
    expect([...mesh.neighbors(0)].sort()).toEqual([1, 3, 4])
    expect(mesh.neighbors(99)).toEqual([])
  })

  it("joins collinear points end to end", () => {
    const mesh = delaunay([
      [2, 2],
      [0, 0],
      [1, 1],
    ])
    expect(mesh.edges).toHaveLength(2)
    expect([...mesh.neighbors(2)].sort()).toEqual([0, 1])
  })

  it("handles many points quickly", () => {
    const random = createRandom("many")
    const points = Array.from({ length: 50_000 }, () => [random.value() * 1000, random.value() * 1000] as Vec2)
    const startedAt = performance.now()
    const { triangles, hull } = delaunay(points)
    expect(performance.now() - startedAt).toBeLessThan(1000)
    expect(triangles).toHaveLength(2 * points.length - hull.length - 2)
  })
})

describe("voronoi", () => {
  const box: Box = [
    [0, 0],
    [100, 80],
  ]
  const random = createRandom("voronoi")
  const points = Array.from({ length: 150 }, () => [random.range(0, 100), random.range(0, 80)] as Vec2)
  const cells = voronoi(points, box)

  it("splits two points down the middle", () => {
    const [left, right] = voronoi(
      [
        [20, 40],
        [60, 40],
      ],
      box,
    )
    expect(left).toEqual([
      [0, 0],
      [40, 0],
      [40, 80],
      [0, 80],
    ])
    expect(right).toEqual([
      [40, 0],
      [100, 0],
      [100, 80],
      [40, 80],
    ])
  })

  it("gives every point a clockwise cell around it", () => {
    expect(cells).toHaveLength(points.length)
    cells.forEach((cell, i) => {
      expect(polygonArea(cell)).toBeGreaterThan(0)
      expect(pointInPolygon(points[i]!, cell)).toBe(true)
    })
  })

  it("covers the box exactly", () => {
    const total = cells.reduce((sum, cell) => sum + polygonArea(cell), 0)
    expect(total).toBeCloseTo(100 * 80, 6)
  })

  it("puts every spot in the cell of its nearest point", () => {
    for (let i = 0; i < 200; i++) {
      const spot: Vec2 = [random.range(0, 100), random.range(0, 80)]
      const distances = points.map(([x, y]) => Math.hypot(x - spot[0], y - spot[1]))
      const nearest = distances.indexOf(Math.min(...distances))
      expect(pointInPolygon(spot, cells[nearest]!)).toBe(true)
    }
  })

  it("gives a lone point the whole box and later copies nothing", () => {
    expect(voronoi([[10, 10]], box)[0]).toHaveLength(4)
    const [first, , copy] = voronoi(
      [
        [10, 10],
        [50, 50],
        [10, 10],
      ],
      box,
    )
    expect(first!.length).toBeGreaterThan(2)
    expect(copy).toEqual([])
  })

  it("reuses a mesh you pass in", () => {
    expect(voronoi(points, box, delaunay(points))).toEqual(cells)
  })
})

describe("relax", () => {
  const box: Box = [
    [0, 0],
    [100, 100],
  ]
  const random = createRandom("relax")
  const points = Array.from({ length: 200 }, () => [random.range(0, 100), random.range(0, 100)] as Vec2)
  const closest = (list: readonly Vec2[]) =>
    Math.min(
      ...list.map((p, i) =>
        Math.min(...list.filter((_, j) => j !== i).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))),
      ),
    )

  it("spreads clumped points apart", () => {
    const relaxed = relax(points, box, 5)
    expect(relaxed).toHaveLength(points.length)
    expect(closest(relaxed)).toBeGreaterThan(closest(points) * 3)
    for (const [x, y] of relaxed) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThanOrEqual(100)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThanOrEqual(100)
    }
  })

  it("moves a lone point to the middle of the box", () => {
    expect(relax([[10, 20]], box)).toEqual([[50, 50]])
  })

  it("returns copies and leaves the input alone", () => {
    const input: Vec2[] = [
      [10, 10],
      [90, 90],
    ]
    expect(relax(input, box, 0)).toEqual(input)
    expect(relax(input, box, 0)[0]).not.toBe(input[0])
    relax(input, box, 2)
    expect(input).toEqual([
      [10, 10],
      [90, 90],
    ])
  })

  it("leaves repeated copies in place", () => {
    const relaxed = relax(
      [
        [10, 10],
        [10, 10],
      ],
      box,
    )
    expect(relaxed).toEqual([
      [50, 50],
      [10, 10],
    ])
  })
})
