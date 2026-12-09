const macSymbols: Record<string, string> = { ctrl: "⌃", alt: "⌥", shift: "⇧", mod: "⌘", meta: "⌘" }
const otherNames: Record<string, string> = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", mod: "Ctrl", meta: "Meta" }
const macOrder = ["ctrl", "alt", "shift", "mod", "meta"]
const otherOrder = ["mod", "ctrl", "meta", "alt", "shift"]
const keyNames: Record<string, string> = { space: "Space", escape: "Esc", enter: "Enter", backspace: "⌫" }

/**
 * Writes a hotkey the way the OS does: `"mod+shift+e"` is `⇧⌘E` on a Mac and `Ctrl+Shift+E` elsewhere.
 *
 * @example
 * formatHotkey("mod+z", false) // "Ctrl+Z"
 */
export function formatHotkey(combo: string, mac = /Mac|iPhone|iPad/.test(navigator.userAgent)): string {
  const parts = combo.toLowerCase().split("+")
  const key = parts.pop() ?? ""
  const name = keyNames[key] ?? key.toUpperCase()
  const held = (mac ? macOrder : otherOrder).filter((modifier) => parts.includes(modifier))
  const names = held.map((modifier) => (mac ? macSymbols : otherNames)[modifier])
  return mac ? [...names, name].join("") : [...names, name].join("+")
}
