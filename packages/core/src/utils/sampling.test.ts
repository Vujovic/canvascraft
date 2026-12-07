import { describe, expect, it } from "vitest"
import { createRandom } from "./random"
import { grid, poissonDisk } from "./sampling"

describe("grid", () => {
  it("places points at cell centres, row by row", () => {
    expect(grid(2)).toEqual([
      [0.25, 0.25],
      [0.75, 0.25],
      [0.25, 0.75],
      [0.75, 0.75],
    ])
    expect(grid(3, 1)).toHaveLength(3)
  })

  it("runs edge to edge with endpoints", () => {
    expect(grid(3, 1, { endpoints: true })).toEqual([
      [0, 0.5],
      [0.5, 0.5],
      [1, 0.5],
    ])
  })
})

describe("poissonDisk", () => {
  const options = { width: 100, height: 60, minDistance: 5 }
  const points = poissonDisk({ ...options, random: createRandom("poisson").value })

  it("keeps every point inside the area and apart", () => {
    for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(100)
      expect(y).toBeGreaterThanOrEqual(0)
      expect(y).toBeLessThan(60)
    }
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const [a, b] = [points[i]!, points[j]!]
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(5)
      }
    }
  })

  it("fills the area densely", () => {
    expect(points.length).toBeGreaterThan(((100 * 60) / (5 * 5 * 1.6)) * 0.8)
  })

  it("is reproducible with a seeded random", () => {
    expect(poissonDisk({ ...options, random: createRandom("poisson").value })).toEqual(points)
  })

  it("rejects a zero distance", () => {
    expect(() => poissonDisk({ ...options, minDistance: 0 })).toThrow(/minDistance/)
  })
})
