import { describe, expect, it, vi } from "vitest"

import { param } from "./params"
import { createParamStore } from "./store"

const schema = () => ({ count: param.int(12, { min: 2, max: 40 }), on: param.boolean(true), at: param.vec2([0, 0]) })

describe("createParamStore", () => {
  it("starts from the defaults and keeps one live values object", () => {
    const params = createParamStore(schema())
    const values = params.values
    params.set({ count: 20 })
    expect(params.values).toBe(values)
    expect(values).toEqual({ count: 20, on: true, at: [0, 0] })
    expect(params.get("count")).toBe(20)
  })

  it("cleans up values and tells listeners only what really changed", () => {
    const params = createParamStore(schema())
    const listener = vi.fn()
    params.subscribe(listener)

    params.set({ count: 99, on: true, at: [0, 0] })
    expect(params.values.count).toBe(40)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenLastCalledWith(params.values, ["count"])

    params.set({ count: 40.2 })
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("changes nothing when any value is bad, and rejects unknown keys", () => {
    const params = createParamStore(schema())
    expect(() => params.set({ count: 5, on: "yes" as unknown as boolean })).toThrow(/Param "on" needs true or false/)
    expect(params.values.count).toBe(12)
    expect(() => params.set({ nope: 1 } as never)).toThrow('[canvascraft] Unknown param "nope"')
  })

  it("resets all values or only some", () => {
    const params = createParamStore(schema())
    params.set({ count: 30, on: false })
    params.reset(["on"])
    expect(params.values).toMatchObject({ count: 30, on: true })
    params.reset()
    expect(params.values.count).toBe(12)
  })

  it("stops calling a listener after it unsubscribes", () => {
    const params = createParamStore(schema())
    const listener = vi.fn()
    const off = params.subscribe(listener)
    off()
    params.set({ count: 3 })
    expect(listener).not.toHaveBeenCalled()
  })
})

describe("JSON", () => {
  it("round-trips values and skips keys the schema doesn't have", () => {
    const params = createParamStore(schema())
    params.set({ count: 30, at: [1, 2] })
    const saved = JSON.stringify(params.toJSON())

    const other = createParamStore(schema())
    other.fromJSON(saved.replace("{", '{"removed":1,'))
    expect(other.values).toEqual({ count: 30, on: true, at: [1, 2] })
  })

  it("takes the whole .json file saved next to an export", () => {
    const params = createParamStore(schema())
    params.fromJSON(JSON.stringify({ time: 1.5, params: { count: 30, on: false } }))
    expect(params.values).toEqual({ count: 30, on: false, at: [0, 0] })
  })

  it("reads a param called params as a value, not as an export file", () => {
    const params = createParamStore({ params: param.int(1) })
    params.fromJSON({ params: 5 })
    expect(params.values.params).toBe(5)
  })

  it("returns a copy, and rejects JSON that isn't an object", () => {
    const params = createParamStore(schema())
    const copy = params.toJSON()
    copy.at[0] = 9
    expect(params.values.at).toEqual([0, 0])
    expect(() => params.fromJSON("[1]")).toThrow("[canvascraft] Params JSON must be an object")
  })
})
