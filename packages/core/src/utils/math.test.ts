import { describe, expect, it } from "vitest"
import { clamp, damp, degToRad, fract, inverseLerp, lerp, mapRange, pingPong, radToDeg, smoothstep } from "./math"

describe("math", () => {
  it("clamps to 0..1 by default", () => {
    expect([clamp(-1), clamp(0.5), clamp(2), clamp(5, 0, 10)]).toEqual([0, 0.5, 1, 5])
  })

  it("lerp and inverseLerp are inverses, and a zero range gives 0", () => {
    expect(inverseLerp(10, 20, lerp(10, 20, 0.3))).toBeCloseTo(0.3)
    expect(inverseLerp(5, 5, 7)).toBe(0)
  })

  it("maps ranges, optionally clamped", () => {
    expect(mapRange(5, 0, 10, 100, 200)).toBe(150)
    expect(mapRange(20, 0, 10, 100, 200)).toBe(300)
    expect(mapRange(20, 0, 10, 100, 200, true)).toBe(200)
  })

  it("smoothstep eases between edges", () => {
    expect([smoothstep(0, 1, -1), smoothstep(0, 1, 0.5), smoothstep(0, 1, 2)]).toEqual([0, 0.5, 1])
  })

  it("fract and pingPong wrap, including negatives", () => {
    expect(fract(-0.25)).toBe(0.75)
    expect([0, 0.25, 0.5, 0.75, 1].map(pingPong)).toEqual([0, 0.5, 1, 0.5, 0])
  })

  it("damp moves toward the target and stays put with no time", () => {
    expect(damp(0, 10, 5, 0)).toBe(0)
    expect(damp(0, 10, 5, 10)).toBeCloseTo(10)
  })

  it("converts degrees and radians", () => {
    expect(degToRad(180)).toBeCloseTo(Math.PI)
    expect(radToDeg(degToRad(37))).toBeCloseTo(37)
  })
})
