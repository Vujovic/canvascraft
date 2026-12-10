import { resolveHotkeys } from "@canvascraft/core"

import { el } from "./dom"
import { formatHotkey } from "./format-hotkey"
import { icon } from "./icons"
import { colors } from "./theme"

import type { ContextType, HotkeyAction, ParamSchema, SketchManager } from "@canvascraft/core"

const labels: Record<HotkeyAction, string> = {
  undo: "Undo",
  redo: "Redo",
  saveState: "Save",
  revert: "Load saved",
  togglePlay: "Play / pause",
  exportFrame: "Export frame",
  record: "Record",
  cancelRecording: "Cancel recording",
}

const paramActions: HotkeyAction[] = ["undo", "redo", "saveState", "revert"]

/**
 * A keyboard button for the panel's header, and the small list of the sketch's hotkeys it opens over the panel. The list
 * shows the keys in use after `settings.hotkeys`, written the way the OS does, and leaves out param keys when the
 * sketch has no params. It closes on a second click, Escape or a click anywhere else.
 *
 * @example
 * const keys = createKeys(manager)
 * header.append(keys.button)
 * panel.append(keys.list)
 */
export function createKeys<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
): { button: HTMLButtonElement; list: HTMLElement; destroy: () => void } {
  const button = el("button", {
    display: "flex",
    padding: "2px",
    border: "none",
    background: "none",
    color: colors.muted,
    cursor: "pointer",
  })
  button.type = "button"
  button.append(icon("keyboard"))
  button.setAttribute("aria-label", "Hotkeys")
  button.title = "Hotkeys"
  button.setAttribute("aria-expanded", "false")

  const list = el("div", {
    position: "absolute",
    top: "40px",
    right: "8px",
    zIndex: "1",
    minWidth: "200px",
    display: "none",
    flexDirection: "column",
    gap: "2px",
    padding: "8px 10px",
    borderRadius: "8px",
    background: colors.background,
    border: `1px solid ${colors.border}`,
    boxShadow: "0 8px 24px rgb(0 0 0 / 0.18)",
    backdropFilter: "blur(8px)",
  })
  list.className = "canvascraft-hotkeys"
  list.setAttribute("role", "dialog")
  list.setAttribute("aria-label", "Hotkeys")

  const rows = () => {
    const hotkeys = resolveHotkeys(manager.props.settings.hotkeys)
    const hasParams = Object.keys(manager.params.schema).length > 0
    return (Object.keys(labels) as HotkeyAction[]).flatMap((action) => {
      const combo = hotkeys[action]
      if (combo === false || (!hasParams && paramActions.includes(action))) return []
      return [
        el(
          "div",
          { display: "flex", justifyContent: "space-between", gap: "12px", fontVariantNumeric: "tabular-nums" },
          el("span", {}, labels[action]),
          el("kbd", { font: "inherit", color: colors.muted }, formatHotkey(combo)),
        ),
      ]
    })
  }

  const isOpen = () => list.style.display !== "none"
  const setOpen = (open: boolean) => {
    if (open) list.replaceChildren(...rows())
    list.style.display = open ? "flex" : "none"
    button.setAttribute("aria-expanded", String(open))
  }

  button.addEventListener("click", () => setOpen(!isOpen()))
  const onPointerDown = (event: PointerEvent) => {
    const target = event.target as Node
    if (isOpen() && !list.contains(target) && !button.contains(target)) setOpen(false)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && isOpen()) setOpen(false)
  }
  document.addEventListener("pointerdown", onPointerDown)
  document.addEventListener("keydown", onKeyDown)

  const sync = () => {
    button.style.display = rows().length > 0 ? "flex" : "none"
  }
  sync()
  let settings = manager.props.settings
  const unsubscribe = manager.subscribe((props) => {
    if (props.settings === settings) return
    settings = props.settings
    sync()
    if (isOpen()) setOpen(true)
  })

  return {
    button,
    list,
    destroy: () => {
      unsubscribe()
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
      list.remove()
    },
  }
}
