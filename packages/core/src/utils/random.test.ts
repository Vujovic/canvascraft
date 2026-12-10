import { describe, expect, it } from "vitest"

import { createRandom, randomSeed } from "./random"

describe("createRandom", () => {
  it("is deterministic per seed", () => {
    const a = createRandom("hello")
    const b = createRandom("hello")
    expect(Array.from({ length: 5 }, () => a.value())).toEqual(Array.from({ length: 5 }, () => b.value()))
  })

  it("treats numeric and string seeds alike", () => {
    expect(createRandom(42).value()).toBe(createRandom("42").value())
  })

  it("keeps noise independent of value() calls", () => {
    const a = createRandom("x")
    const b = createRandom("x")
    b.value()
    b.value()
    expect(a.noise2D(0.3, 0.7)).toBe(b.noise2D(0.3, 0.7))
  })

  it("keeps noise roughly in -1..1", () => {
    const r = createRandom(1)
    for (let i = 0; i < 2000; i++) {
      expect(Math.abs(r.noise3D(i * 0.37, i * 0.11, i * 0.05))).toBeLessThanOrEqual(1.05)
    }
  })
})

describe("random additions", () => {
  it("weighted favours larger weights and never picks a zero weight", () => {
    const random = createRandom("weights")
    const counts = [0, 0, 0]
    for (let i = 0; i < 4000; i++) counts[random.weighted([1, 0, 3])]!++
    expect(counts[1]).toBe(0)
    expect(counts[2]! / counts[0]!).toBeGreaterThan(2.5)
    expect(counts[2]! / counts[0]!).toBeLessThan(3.5)
    expect(() => random.weighted([0, 0])).toThrow(/more than 0/)
  })

  it("pickWeighted returns items and checks lengths", () => {
    const random = createRandom("pick")
    expect(random.pickWeighted(["a", "b"], [0, 1])).toBe("b")
    expect(() => random.pickWeighted(["a", "b"], [1])).toThrow(/one weight per item/)
  })

  it("places sphere points on and inside the sphere", () => {
    const random = createRandom("sphere")
    for (let i = 0; i < 200; i++) {
      expect(Math.hypot(...random.onSphere(2))).toBeCloseTo(2, 10)
      expect(Math.hypot(...random.insideSphere(2))).toBeLessThanOrEqual(2)
    }
  })

  it("fork is deterministic and unaffected by draws on the parent", () => {
    const a = createRandom("piece")
    const b = createRandom("piece")
    b.value()
    b.value()
    expect(a.fork("stars").value()).toBe(b.fork("stars").value())
    expect(a.fork("stars").value()).not.toBe(a.fork("clouds").value())
  })

  it("loopNoise matches at the start and end of the loop", () => {
    const random = createRandom("loop")
    for (let i = 0; i < 50; i++) {
      const [x, y] = [i * 0.37, i * 0.11]
      expect(random.loopNoise(x, y, 1)).toBeCloseTo(random.loopNoise(x, y, 0), 10)
    }
  })

  it("noise1D and noise4D stay roughly within -1..1", () => {
    const random = createRandom("range")
    for (let i = 0; i < 2000; i++) {
      expect(Math.abs(random.noise1D(i * 0.173))).toBeLessThanOrEqual(1.05)
      expect(Math.abs(random.noise4D(i * 0.37, i * 0.11, i * 0.05, i * 0.23))).toBeLessThanOrEqual(1.05)
    }
  })

  it("has seeded fractal noise", () => {
    const a = createRandom("fbm")
    const b = createRandom("fbm")
    b.value()
    expect(a.fbm2D(0.3, 0.7)).toBe(b.fbm2D(0.3, 0.7))
    expect(a.fbm3D(0.3, 0.7, 0.2, { octaves: 1 })).toBe(a.noise3D(0.3, 0.7, 0.2))
  })

  it("scales curl noise by frequency and amplitude", () => {
    const random = createRandom("curl")
    const [x, y] = random.curl2D(0.3, 0.7, 0.2)
    const [sx, sy] = random.curl2D(0.15, 0.35, 0.1, 2, 3)
    expect(sx).toBeCloseTo(x * 3)
    expect(sy).toBeCloseTo(y * 3)
  })

  it("noise4D is continuous", () => {
    const random = createRandom("smooth")
    for (let i = 0; i < 500; i++) {
      const [x, y, z, w] = [i * 0.173, i * 0.091, i * 0.037, i * 0.059]
      expect(Math.abs(random.noise4D(x, y, z, w + 1e-3) - random.noise4D(x, y, z, w))).toBeLessThan(0.01)
    }
  })

  it("randomSeed gives a usable string seed", () => {
    const seed = randomSeed()
    expect(seed).toMatch(/^\d+$/)
    expect(createRandom(seed).value()).toBe(createRandom(seed).value())
  })
})
