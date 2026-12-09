import { expect, it } from "vitest"
import { formatHotkey } from "./format-hotkey"

it("writes hotkeys the Mac way and the Windows/Linux way", () => {
  expect(formatHotkey("mod+shift+e", true)).toBe("⇧⌘E")
  expect(formatHotkey("mod+alt+z", true)).toBe("⌥⌘Z")
  expect(formatHotkey("mod+shift+e", false)).toBe("Ctrl+Shift+E")
  expect(formatHotkey("mod+alt+z", false)).toBe("Ctrl+Alt+Z")
  expect(formatHotkey("space", false)).toBe("Space")
  expect(formatHotkey("escape", true)).toBe("Esc")
})
