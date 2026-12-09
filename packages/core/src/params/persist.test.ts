import { describe, expect, it } from "vitest"
import { param } from "./params"
import { persistParams, type ParamStorage } from "./persist"
import { createParamStore } from "./store"

const memory = (): ParamStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (key) => data.get(key) ?? null, setItem: (key, value) => void data.set(key, value) }
}

const schema = () => ({ count: param.int(12, { min: 2, max: 40 }), at: param.vec2([0, 0]) })

describe("persistParams", () => {
  it("saves changes and restores them in a new store", () => {
    const storage = memory()
    const first = createParamStore(schema())
    persistParams(first, "k", storage)
    first.set({ count: 20, at: [1, 2] })

    const second = createParamStore(schema())
    persistParams(second, "k", storage)
    expect(second.values).toEqual({ count: 20, at: [1, 2] })
  })

  it("lets a changed code default win over the saved value", () => {
    const storage = memory()
    const first = createParamStore(schema())
    persistParams(first, "k", storage)
    first.set({ count: 20 })

    const second = createParamStore({ ...schema(), count: param.int(5, { min: 2, max: 40 }) })
    persistParams(second, "k", storage)
    expect(second.values.count).toBe(5)
  })

  it("skips unknown keys and values that no longer fit, and clamps the rest", () => {
    const storage = memory()
    storage.setItem(
      "k",
      JSON.stringify({
        gone: { value: 1, default: 1 },
        count: { value: 99, default: 12 },
        at: { value: "oops", default: [0, 0] },
      }),
    )
    const store = createParamStore(schema())
    persistParams(store, "k", storage)
    expect(store.values).toEqual({ count: 40, at: [0, 0] })
  })

  it("ignores broken JSON and storage errors", () => {
    const storage = memory()
    storage.setItem("k", "{not json")
    const store = createParamStore(schema())
    persistParams(store, "k", storage)
    expect(store.values.count).toBe(12)

    storage.setItem = () => {
      throw new Error("quota")
    }
    expect(() => store.set({ count: 3 })).not.toThrow()
  })

  it("stops saving after the returned function runs", () => {
    const storage = memory()
    const store = createParamStore(schema())
    const stop = persistParams(store, "k", storage)
    stop()
    store.set({ count: 20 })
    expect(storage.data.has("k")).toBe(false)
  })
})
