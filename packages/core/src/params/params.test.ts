import { describe, expect, it } from "vitest"
import { coerceParam, defaultValues, param } from "./params"

describe("param builders", () => {
  it("build descriptors with their kind, value and options", () => {
    expect(param.int(12, { min: 2, max: 40, reload: true })).toEqual({
      kind: "int",
      value: 12,
      min: 2,
      max: 40,
      reload: true,
    })
    expect(param.select("dot", ["dot", "line"])).toEqual({ kind: "select", value: "dot", options: ["dot", "line"] })
  })

  it("reload seeds by default, unless turned off", () => {
    expect(param.seed(7).reload).toBe(true)
    expect(param.seed(7, { reload: false }).reload).toBe(false)
    expect(Number.isInteger(param.seed().value)).toBe(true)
  })

  it("clean up starting values and reject impossible ones", () => {
    expect(param.int(3.6, { max: 3 }).value).toBe(3)
    expect(() => param.number(1, { min: 2, max: 1 })).toThrow(/min \(2\) is larger than max \(1\)/)
    expect(() => param.select("x" as "a", ["a", "b"])).toThrow(/one of \["a","b"\]/)
    expect(() => param.color("not a colour")).toThrow(/a CSS colour/)
  })
})

describe("coerceParam", () => {
  it("clamps and rounds numbers", () => {
    expect(coerceParam(param.number(0, { min: 0, max: 1 }), 2)).toBe(1)
    expect(coerceParam(param.int(0), 2.5)).toBe(3)
    expect(coerceParam(param.vec2([0, 0], { min: -1, max: 1 }), [-5, 0.5])).toEqual([-1, 0.5])
  })

  it("names the param and the expected value when it throws", () => {
    expect(() => coerceParam(param.number(0), "1", "count")).toThrow('Param "count" needs a finite number, got "1"')
    expect(() => coerceParam(param.number(0), NaN, "count")).toThrow(/finite number/)
    expect(() => coerceParam(param.boolean(true), 1, "on")).toThrow(/true or false/)
    expect(() => coerceParam(param.vec2([0, 0]), [1], "at")).toThrow(/an \[x, y\] pair/)
  })
})

describe("defaultValues", () => {
  it("copies every starting value, so changing one doesn't change the schema", () => {
    const schema = { count: param.int(12), at: param.vec2([1, 2]) }
    const values = defaultValues(schema)
    values.at[0] = 5
    expect(values).toEqual({ count: 12, at: [5, 2] })
    expect(schema.at.value).toEqual([1, 2])
  })
})
