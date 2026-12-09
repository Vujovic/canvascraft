import { describe, expect, it, vi } from "vitest"
import { createParamHistory } from "./history"
import { param } from "./params"
import { createParamStore } from "./store"

const setup = (limit?: number) => {
  const store = createParamStore({ count: param.int(1), at: param.vec2([0, 0]) })
  return { store, history: createParamHistory(store, { limit }) }
}

describe("createParamHistory", () => {
  it("undoes and redoes one change at a time", () => {
    const { store, history } = setup()
    expect(history.canUndo).toBe(false)

    store.set({ count: 2 })
    store.set({ count: 3, at: [1, 1] })

    history.undo()
    expect(store.values).toEqual({ count: 2, at: [0, 0] })
    history.undo()
    expect(store.values).toEqual({ count: 1, at: [0, 0] })
    expect(history.canUndo).toBe(false)

    history.redo()
    history.redo()
    expect(store.values).toEqual({ count: 3, at: [1, 1] })
    expect(history.canRedo).toBe(false)
  })

  it("only puts back the keys a step changed", () => {
    const { store, history } = setup()
    store.set({ count: 2 })
    store.set({ at: [5, 5] })
    history.undo()
    history.undo()
    store.set({ at: [9, 9] })
    expect(store.values).toEqual({ count: 1, at: [9, 9] })
  })

  it("clears the redo steps on a new change", () => {
    const { store, history } = setup()
    store.set({ count: 2 })
    history.undo()
    store.set({ count: 5 })
    expect(history.canRedo).toBe(false)
    history.undo()
    expect(store.values.count).toBe(1)
  })

  it("keeps at most limit steps and does nothing with nothing to undo", () => {
    const { store, history } = setup(2)
    for (const count of [2, 3, 4]) store.set({ count })
    history.undo()
    history.undo()
    history.undo()
    expect(store.values.count).toBe(2)
  })

  it("stops recording after stop", () => {
    const { store, history } = setup()
    history.stop()
    store.set({ count: 2 })
    expect(history.canUndo).toBe(false)
  })

  it("turns everything between begin and end into one step", () => {
    const { store, history } = setup()
    history.begin()
    for (const count of [2, 3, 4]) store.set({ count })
    store.set({ at: [1, 1] })
    history.end()

    history.undo()
    expect(store.values).toEqual({ count: 1, at: [0, 0] })
    history.redo()
    expect(store.values).toEqual({ count: 4, at: [1, 1] })
  })

  it("skips a group that ends where it started, and closes an open group on undo", () => {
    const { store, history } = setup()
    history.begin()
    store.set({ count: 5 })
    store.set({ count: 1 })
    history.end()
    expect(history.canUndo).toBe(false)

    history.begin()
    store.set({ count: 3 })
    history.undo()
    expect(store.values.count).toBe(1)
  })

  it("reverts to the saved values as one undoable step", () => {
    const { store, history } = setup()
    expect(history.revert()).toBe(false)

    store.set({ count: 2, at: [1, 1] })
    history.save()
    store.set({ count: 5 })
    store.set({ at: [3, 3] })

    expect(history.revert()).toBe(true)
    expect(store.values).toEqual({ count: 2, at: [1, 1] })
    history.undo()
    expect(store.values).toEqual({ count: 5, at: [3, 3] })
  })

  it("writes the saved copy to storage and reads it back in a new history", () => {
    const data = new Map<string, string>()
    const saveTo = {
      key: "saved",
      storage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, v: string) => void data.set(key, v),
      },
    }
    const first = createParamStore({ count: param.int(1) })
    first.set({ count: 7 })
    createParamHistory(first, { saveTo }).save()

    const second = createParamStore({ count: param.int(1) })
    const history = createParamHistory(second, { saveTo })
    expect(history.saved).toBe(true)
    history.revert()
    expect(second.values.count).toBe(7)
  })

  it("tells listeners when what it can do changes", () => {
    const { store, history } = setup()
    const listener = vi.fn()
    history.subscribe(listener)

    store.set({ count: 2 })
    history.undo()
    history.redo()
    history.save()
    expect(listener).toHaveBeenCalledTimes(4)

    history.begin()
    store.set({ count: 3 })
    expect(listener).toHaveBeenCalledTimes(4)
    history.end()
    expect(listener).toHaveBeenCalledTimes(5)
  })
})
