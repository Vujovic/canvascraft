import { describe, expect, it } from "vitest"

import * as vec2 from "./vec2"

describe("vec2", () => {
  it("does arithmetic without changing its inputs", () => {
    const a = [1, 2] as const
    expect(vec2.add(a, [3, 4])).toEqual([4, 6])
    expect(vec2.sub(a, [3, 4])).toEqual([-2, -2])
    expect(vec2.scale(a, 3)).toEqual([3, 6])
    expect(vec2.div([4, 6], 2)).toEqual([2, 3])
    expect(vec2.lerp([0, 0], [10, 20], 0.5)).toEqual([5, 10])
    expect(a).toEqual([1, 2])
  })

  it("measures products and lengths", () => {
    expect(vec2.dot([1, 0], [0, 1])).toBe(0)
    expect(vec2.cross([1, 0], [0, 1])).toBe(1)
    expect(vec2.length([3, 4])).toBe(5)
    expect(vec2.lengthSq([3, 4])).toBe(25)
    expect(vec2.distance([1, 1], [4, 5])).toBe(5)
    expect(vec2.distanceSq([1, 1], [4, 5])).toBe(25)
    expect(vec2.normalize([3, 4])).toEqual([0.6, 0.8])
    expect(vec2.normalize([0, 0])).toEqual([0, 0])
  })

  it("sets and limits lengths", () => {
    expect(vec2.setLength([3, 4], 10)).toEqual([6, 8])
    expect(vec2.setLength([0, 0], 10)).toEqual([0, 0])
    expect(vec2.limit([30, 40], 5)).toEqual([3, 4])
    expect(vec2.limit([3, 4], 10)).toEqual([3, 4])
    const short = [1, 1] as const
    expect(vec2.limit(short, 10)).not.toBe(short)
  })

  it("handles angles and rotation", () => {
    expect(vec2.angle([0, 1])).toBeCloseTo(Math.PI / 2)
    expect(vec2.equals(vec2.fromAngle(Math.PI, 2), [-2, 0])).toBe(true)
    expect(vec2.equals(vec2.rotate([1, 0], Math.PI / 2), [0, 1])).toBe(true)
    expect(vec2.equals(vec2.rotate([2, 1], Math.PI, [1, 1]), [0, 1])).toBe(true)
  })
})
