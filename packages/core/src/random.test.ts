import { describe, expect, it } from "vitest"
import { createRandom } from "./random"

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
