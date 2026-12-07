import { describe, expect, it } from "vitest"
import { createEmitter } from "./events"

describe("createEmitter", () => {
  it("calls listeners in order until they unsubscribe", () => {
    const emitter = createEmitter<number>()
    const seen: string[] = []
    const offA = emitter.subscribe((n) => seen.push(`a${n}`))
    emitter.subscribe((n) => seen.push(`b${n}`))

    emitter.emit(1)
    offA()
    emitter.emit(2)

    expect(seen).toEqual(["a1", "b1", "b2"])
  })

  it("ignores a second unsubscribe", () => {
    const emitter = createEmitter<void>()
    const off = emitter.subscribe(() => {})
    off()
    expect(() => off()).not.toThrow()
  })
})
