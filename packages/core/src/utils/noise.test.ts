import { describe, expect, it } from "vitest"

import { createNoise } from "./noise"
import { createRandom } from "./random"

const noiseFor = (seed: string) => createNoise(createRandom(seed).value)
const points = Array.from({ length: 500 }, (_, i) => [i * 0.173, i * 0.091, i * 0.037] as const)

describe("createNoise", () => {
  it("is deterministic for the same random source, and differs between seeds", () => {
    const a = noiseFor("a")
    const b = noiseFor("a")
    const c = noiseFor("c")
    expect(points.map(([x, y]) => a.noise2D(x, y))).toEqual(points.map(([x, y]) => b.noise2D(x, y)))
    expect(points.map(([x, y]) => a.noise2D(x, y))).not.toEqual(points.map(([x, y]) => c.noise2D(x, y)))
  })

  it("stays roughly within -1..1 in 2D", () => {
    const n = noiseFor("range")
    for (const [x, y] of points) expect(Math.abs(n.noise2D(x, y))).toBeLessThanOrEqual(1.05)
  })

  it("is continuous: a tiny step gives a tiny change", () => {
    const n = noiseFor("smooth")
    for (const [x, y, z] of points) {
      expect(Math.abs(n.noise2D(x + 1e-3, y) - n.noise2D(x, y))).toBeLessThan(0.01)
      expect(Math.abs(n.noise3D(x, y, z + 1e-3) - n.noise3D(x, y, z))).toBeLessThan(0.01)
    }
  })

  it("has no seams in 3D: walking a line in tiny steps never jumps", () => {
    const n = noiseFor("seams")
    const step = 1e-5
    let previous = n.noise3D(0, 0.37, 0.71)
    let jump = 0
    for (let i = 1; i <= 300_000; i++) {
      const value = n.noise3D(i * step, 0.37 + i * step * 0.5, 0.71 + i * step * 0.25)
      jump = Math.max(jump, Math.abs(value - previous))
      previous = value
    }
    expect(jump).toBeLessThan(1e-4)
  })

  it("stays roughly within -1..1 in 3D", () => {
    const n = noiseFor("range")
    for (const [x, y, z] of points) expect(Math.abs(n.noise3D(x, y, z))).toBeLessThanOrEqual(1.05)
  })
})

describe("fbm", () => {
  it("equals plain noise with one octave", () => {
    const n = noiseFor("fbm")
    for (const [x, y, z] of points.slice(0, 50)) {
      expect(n.fbm2D(x, y, { octaves: 1, frequency: 3 })).toBe(n.noise2D(x * 3, y * 3))
      expect(n.fbm3D(x, y, z, { octaves: 1 })).toBe(n.noise3D(x, y, z))
    }
  })

  it("adds detail with more octaves and stays roughly within -amplitude..amplitude", () => {
    const n = noiseFor("fbm")
    const one = points.map(([x, y]) => n.fbm2D(x, y, { octaves: 1 }))
    const six = points.map(([x, y]) => n.fbm2D(x, y, { octaves: 6, amplitude: 10 }))
    expect(six).not.toEqual(one.map((v) => v * 10))
    for (const value of six) expect(Math.abs(value)).toBeLessThanOrEqual(10.5)
  })

  it("is continuous", () => {
    const n = noiseFor("fbm")
    for (const [x, y, z] of points) {
      expect(Math.abs(n.fbm2D(x + 1e-4, y) - n.fbm2D(x, y))).toBeLessThan(0.01)
      expect(Math.abs(n.fbm3D(x, y, z + 1e-4) - n.fbm3D(x, y, z))).toBeLessThan(0.01)
    }
  })

  it("rejects octaves below 1 or fractional", () => {
    const n = noiseFor("fbm")
    expect(() => n.fbm2D(0, 0, { octaves: 0 })).toThrow(/1 or more/)
    expect(() => n.fbm2D(0, 0, { octaves: 2.5 })).toThrow(/1 or more/)
  })
})

describe("curl2D", () => {
  it("follows the noise contours: it is perpendicular to the slope", () => {
    const n = noiseFor("curl")
    const h = 1e-4
    for (const [x, y, z] of points.slice(0, 100)) {
      const slope = [
        (n.noise3D(x + h, y, z) - n.noise3D(x - h, y, z)) / (2 * h),
        (n.noise3D(x, y + h, z) - n.noise3D(x, y - h, z)) / (2 * h),
      ]
      const [cx, cy] = n.curl2D(x, y, z)
      expect(cx * slope[0]! + cy * slope[1]!).toBeCloseTo(0, 4)
      expect(Math.hypot(cx, cy)).toBeCloseTo(Math.hypot(slope[0]!, slope[1]!), 4)
    }
  })

  it("has no divergence: flow neither gathers nor spreads", () => {
    const n = noiseFor("curl")
    const h = 1e-3
    for (const [x, y] of points.slice(0, 100)) {
      const divergence =
        (n.curl2D(x + h, y)[0] - n.curl2D(x - h, y)[0]) / (2 * h) +
        (n.curl2D(x, y + h)[1] - n.curl2D(x, y - h)[1]) / (2 * h)
      expect(Math.abs(divergence)).toBeLessThan(0.05)
    }
  })
})
