import { describe, expect, it } from "vitest"

import { createRandom } from "./random"
import { createQuadtree, createSpatialHash } from "./spatial"

import type { Vec2 } from "./vec2"

function randomPoints(count: number, size: number): Vec2[] {
  const random = createRandom(7)
  return Array.from({ length: count }, () => [random.range(-size, size), random.range(-size, size)])
}

const byIndex = (a: number, b: number) => a - b

describe("createSpatialHash", () => {
  it("finds the same points as a brute-force search", () => {
    const points = randomPoints(500, 100)
    const hash = createSpatialHash<number>(15)
    points.forEach((p, i) => hash.insert(p, i))

    for (const [center, radius] of [
      [[0, 0], 15],
      [[-80, 40], 32],
      [[99, -99], 5],
      [[10, 10], 0],
    ] as const) {
      const expected = points.flatMap(([x, y], i) => (Math.hypot(x - center[0], y - center[1]) <= radius ? [i] : []))
      expect(hash.query(center, radius).sort(byIndex)).toEqual(expected)
    }
  })

  it("includes points exactly on the radius and the box edges", () => {
    const hash = createSpatialHash<string>(10)
    hash.insert([10, 0], "edge")
    hash.insert([10.001, 0], "outside")
    expect(hash.query([0, 0], 10)).toEqual(["edge"])
    expect(
      hash.queryBox([
        [0, -1],
        [10, 1],
      ]),
    ).toEqual(["edge"])
  })

  it("finds points in a box like a brute-force search", () => {
    const points = randomPoints(500, 100)
    const hash = createSpatialHash<number>(12)
    points.forEach((p, i) => hash.insert(p, i))
    const expected = points.flatMap(([x, y], i) => (x >= -30 && x <= 45 && y >= -5 && y <= 70 ? [i] : []))
    expect(
      hash
        .queryBox([
          [-30, -5],
          [45, 70],
        ])
        .sort(byIndex),
    ).toEqual(expected)
  })

  it("keeps several items at the same position", () => {
    const hash = createSpatialHash<string>(5)
    hash.insert([1, 1], "a")
    hash.insert([1, 1], "b")
    expect(hash.query([1, 1], 0).sort()).toEqual(["a", "b"])
    expect(hash.size).toBe(2)
  })

  it("copies positions, so moving a point needs a fresh insert", () => {
    const point: [number, number] = [0, 0]
    const hash = createSpatialHash<string>(5)
    hash.insert(point, "p")
    point[0] = 50
    expect(hash.query([0, 0], 1)).toEqual(["p"])
    hash.clear()
    hash.insert(point, "p")
    expect(hash.query([50, 0], 1)).toEqual(["p"])
  })

  it("empties on clear", () => {
    const hash = createSpatialHash<number>(5)
    hash.insert([1, 2], 1)
    hash.clear()
    expect(hash.size).toBe(0)
    expect(hash.query([1, 2], 10)).toEqual([])
  })

  it("returns nothing for a negative radius or an inside-out box", () => {
    const hash = createSpatialHash<number>(5)
    hash.insert([0, 0], 1)
    expect(hash.query([0, 0], -1)).toEqual([])
    expect(
      hash.queryBox([
        [5, 5],
        [0, 0],
      ]),
    ).toEqual([])
  })

  it("handles a radius far larger than the grid", () => {
    const hash = createSpatialHash<number>(1)
    hash.insert([0, 0], 1)
    hash.insert([3, 4], 2)
    expect(hash.query([0, 0], 1e9).sort(byIndex)).toEqual([1, 2])
    expect(hash.query([0, 0], Infinity).sort(byIndex)).toEqual([1, 2])
  })

  it("rejects a cell size that isn't a positive number", () => {
    expect(() => createSpatialHash(0)).toThrow(RangeError)
    expect(() => createSpatialHash(-2)).toThrow(RangeError)
    expect(() => createSpatialHash(Number.NaN)).toThrow(RangeError)
    expect(() => createSpatialHash(Infinity)).toThrow(RangeError)
  })
})

describe("createQuadtree", () => {
  const box = [
    [-100, -100],
    [100, 100],
  ] as const

  it("finds the same points as a brute-force search", () => {
    const points = randomPoints(2000, 100)
    const tree = createQuadtree<number>(box)
    points.forEach((p, i) => tree.insert(p, i))

    for (const [center, radius] of [
      [[0, 0], 15],
      [[-80, 40], 32],
      [[99, -99], 5],
      [[10, 10], 0],
      [[0, 0], 500],
    ] as const) {
      const expected = points.flatMap(([x, y], i) => (Math.hypot(x - center[0], y - center[1]) <= radius ? [i] : []))
      expect(tree.query(center, radius).sort(byIndex)).toEqual(expected)
    }
  })

  it("finds points in a box like a brute-force search", () => {
    const points = randomPoints(2000, 100)
    const tree = createQuadtree<number>(box)
    points.forEach((p, i) => tree.insert(p, i))
    const expected = points.flatMap(([x, y], i) => (x >= -30 && x <= 45 && y >= -5 && y <= 70 ? [i] : []))
    expect(
      tree
        .queryBox([
          [-30, -5],
          [45, 70],
        ])
        .sort(byIndex),
    ).toEqual(expected)
  })

  it("keeps points on the box edges and skips points outside it", () => {
    const tree = createQuadtree<string>(box)
    expect(tree.insert([100, 100], "corner")).toBe(true)
    expect(tree.insert([-100, 0], "edge")).toBe(true)
    expect(tree.insert([100.5, 0], "outside")).toBe(false)
    expect(tree.insert([Number.NaN, 0], "nan")).toBe(false)
    expect(tree.size).toBe(2)
    expect(tree.queryBox(box).sort()).toEqual(["corner", "edge"])
  })

  it("handles many items at the same position", () => {
    const tree = createQuadtree<number>(box)
    for (let i = 0; i < 1000; i++) tree.insert([5, 5], i)
    expect(tree.query([5, 5], 0)).toHaveLength(1000)
    expect(tree.query([0, 0], 1)).toEqual([])
  })

  it("copies positions and empties on clear", () => {
    const point: [number, number] = [0, 0]
    const tree = createQuadtree<string>(box)
    tree.insert(point, "p")
    point[0] = 50
    expect(tree.query([0, 0], 1)).toEqual(["p"])
    tree.clear()
    expect(tree.size).toBe(0)
    expect(tree.query([0, 0], 1)).toEqual([])
    tree.insert(point, "p")
    expect(tree.query([50, 0], 1)).toEqual(["p"])
  })

  it("returns nothing for a negative radius or an inside-out box", () => {
    const tree = createQuadtree<number>(box)
    tree.insert([0, 0], 1)
    expect(tree.query([0, 0], -1)).toEqual([])
    expect(
      tree.queryBox([
        [5, 5],
        [0, 0],
      ]),
    ).toEqual([])
  })

  it("finds the nearest point like a brute-force search", () => {
    const points = randomPoints(2000, 100)
    const tree = createQuadtree<number>(box)
    points.forEach((p, i) => tree.insert(p, i))
    const distance = (i: number, [x, y]: Vec2) => Math.hypot(points[i]![0] - x, points[i]![1] - y)

    for (const target of randomPoints(200, 150)) {
      const closest = points.reduce((best, _, i) => (distance(i, target) < distance(best, target) ? i : best), 0)
      expect(distance(tree.nearest(target)!, target)).toBe(distance(closest, target))
    }
  })

  it("respects maxDistance, edge included", () => {
    const tree = createQuadtree<string>(box)
    tree.insert([30, 40], "a")
    expect(tree.nearest([0, 0], 49)).toBeUndefined()
    expect(tree.nearest([0, 0], 50)).toBe("a")
    expect(tree.nearest([0, 0], -1)).toBeUndefined()
  })

  it("returns undefined for an empty tree and finds a point at the position itself", () => {
    const tree = createQuadtree<string>(box)
    expect(tree.nearest([0, 0])).toBeUndefined()
    tree.insert([3, 3], "self")
    tree.insert([4, 4], "other")
    expect(tree.nearest([3, 3])).toBe("self")
  })

  it("rejects a box that isn't finite or is inside out", () => {
    expect(() =>
      createQuadtree([
        [0, 0],
        [Infinity, 10],
      ]),
    ).toThrow(RangeError)
    expect(() =>
      createQuadtree([
        [10, 0],
        [0, 10],
      ]),
    ).toThrow(RangeError)
  })
})
