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
