import { describe, expect, expectTypeOf, it } from "vitest"

import {
  clamp,
  damp,
  dampArray,
  degToRad,
  fract,
  inverseLerp,
  lerp,
  lerpAngle,
  lerpArray,
  lerpFrames,
  linspace,
  mapRange,
  mod,
  pingPong,
  radToDeg,
  smoothstep,
  snapToPixel,
  wrap,
} from "./math"

describe("math", () => {
  it("clamps to 0..1 by default", () => {
    expect([clamp(-1), clamp(0.5), clamp(2), clamp(5, 0, 10)]).toEqual([0, 0.5, 1, 5])
  })

  it("lerpAngle takes the short way round", () => {
    expect(lerpAngle(0, Math.PI / 2, 0.5)).toBeCloseTo(Math.PI / 4)
    expect(lerpAngle(degToRad(350), degToRad(10), 0.5)).toBeCloseTo(2 * Math.PI)
    expect(radToDeg(lerpAngle(degToRad(10), degToRad(350), 0.5))).toBeCloseTo(0)
    expect(lerpAngle(0, 4 * Math.PI + 0.5, 1)).toBeCloseTo(0.5)
    expect(lerpAngle(1, 2, 0)).toBe(1)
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

describe("math additions", () => {
  type Vec2 = readonly [number, number]

  it("mod is always positive", () => {
    expect([mod(5, 4), mod(-1, 4), mod(-4, 4)]).toEqual([1, 3, 0])
  })

  it("wraps into [min, max)", () => {
    expect([wrap(370, 0, 360), wrap(-10, 0, 360), wrap(5, -1, 1), wrap(3, 2, 2)]).toEqual([10, 350, -1, 2])
  })

  it("linspace with and without the endpoint", () => {
    expect(linspace(4)).toEqual([0, 0.25, 0.5, 0.75])
    expect(linspace(5, true)).toEqual([0, 0.25, 0.5, 0.75, 1])
    expect([linspace(0), linspace(1, true)]).toEqual([[], [0]])
  })

  it("lerpArray and dampArray work per component and keep tuples", () => {
    const a: Vec2 = [0, 0]
    const b: Vec2 = [10, 20]
    const mid = lerpArray(a, b, 0.5)
    expect(mid).toEqual([5, 10])
    expectTypeOf(mid).toEqualTypeOf<[number, number]>()
    expect(dampArray(a, b, 5, 0)).toEqual([0, 0])
    expect(() => lerpArray([0], [1, 2], 0.5)).toThrow(/same length/)
  })

  it("lerpFrames steps through keyframes", () => {
    expect([0, 0.25, 0.5, 1].map((t) => lerpFrames([0, 10, 0], t))).toEqual([0, 5, 10, 0])
    expect(
      lerpFrames(
        [
          [0, 0],
          [10, 20],
        ],
        0.5,
      ),
    ).toEqual([5, 10])
    expect([lerpFrames([7], 0.5), lerpFrames([0, 10], 2)]).toEqual([7, 10])
  })

  it("snapToPixel rounds to whole real pixels", () => {
    expect([snapToPixel(1.3, 2), snapToPixel(1.2, 2), snapToPixel(10.4, 1), snapToPixel(-0.3, 2)]).toEqual([
      1.5, 1, 10, -0.5,
    ])
    expect(snapToPixel(0.1, 300 / 2.54) * (300 / 2.54)).toBeCloseTo(12)
  })
})
