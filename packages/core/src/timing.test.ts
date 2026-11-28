import { describe, expect, it } from "vitest"
import { computeTiming } from "./timing"

describe("computeTiming", () => {
  it("derives exact frames from time (no float drift)", () => {
    for (let i = 0; i < 300; i++) {
      expect(computeTiming(i / 30, { fps: 30 }).frame).toBe(i)
    }
  })

  it("counts frames without an extra one from float noise", () => {
    expect(computeTiming(0, { fps: 30, duration: 4 }).totalFrames).toBe(120)
    expect(computeTiming(0, { fps: 30, duration: 0.1 }).totalFrames).toBe(3)
  })

  it("wraps when looping and stops when not", () => {
    expect(computeTiming(5, { duration: 4 }).time).toBeCloseTo(1)
    const end = computeTiming(5, { duration: 4, loop: false })
    expect([end.time, end.ended]).toEqual([4, true])
  })
})
