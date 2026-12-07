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
})
