import { describe, expect, it } from "vitest"
import { matchesHotkey, resolveHotkeys } from "./hotkeys"

const key = (init: Partial<KeyboardEvent>) =>
  ({ key: "", code: "", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...init }) as KeyboardEvent

describe("matchesHotkey", () => {
  it("treats mod as ⌘ or Ctrl and needs exact modifiers", () => {
    expect(matchesHotkey("mod+s", key({ key: "s", metaKey: true }))).toBe(true)
    expect(matchesHotkey("mod+s", key({ key: "s", ctrlKey: true }))).toBe(true)
    expect(matchesHotkey("mod+s", key({ key: "S", ctrlKey: true, shiftKey: true }))).toBe(false)
    expect(matchesHotkey("mod+shift+s", key({ key: "S", ctrlKey: true, shiftKey: true }))).toBe(true)
    expect(matchesHotkey("s", key({ key: "s", ctrlKey: true }))).toBe(false)
  })

  it("matches named keys and falls back to the key's code", () => {
    expect(matchesHotkey("space", key({ key: " ", code: "Space" }))).toBe(true)
    expect(matchesHotkey("escape", key({ key: "Escape", code: "Escape" }))).toBe(true)
    expect(matchesHotkey("alt+p", key({ key: "π", code: "KeyP", altKey: true }))).toBe(true)
    expect(matchesHotkey("shift+1", key({ key: "!", code: "Digit1", shiftKey: true }))).toBe(true)
  })

  it("rejects unknown modifiers", () => {
    expect(() => matchesHotkey("cmd+s", key({ key: "s" }))).toThrow(/Unknown modifier "cmd"/)
  })
})

describe("resolveHotkeys", () => {
  it("applies changes over the defaults, and false turns everything off", () => {
    expect(resolveHotkeys(undefined)).toMatchObject({ exportFrame: "mod+e", undo: "mod+z", togglePlay: "space" })
    expect(resolveHotkeys(true).record).toBe("mod+shift+e")
    expect(resolveHotkeys({ togglePlay: "p", record: false })).toMatchObject({
      togglePlay: "p",
      record: false,
      undo: "mod+z",
    })
    expect(Object.values(resolveHotkeys(false)).every((combo) => combo === false)).toBe(true)
  })
})
