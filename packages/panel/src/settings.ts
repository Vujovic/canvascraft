import { el } from "./dom"
import { icon } from "./icons"
import { button, colors } from "./theme"

import type { ContextType, ParamSchema, SketchManager } from "@canvascraft/core"

/**
 * The panel's Settings section, folded until you click its heading. For sketches with params it starts with Undo, Redo,
 * Save, Load (the saved copy), Reset and Open (a `.json` file, like the one saved next to an export). Later rows go in
 * `content`. `open` loads a file the same way the Open button does.
 *
 * @example
 * const settings = createSettings(manager)
 * settings.content.append(exportRow)
 */
export function createSettings<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
): { element: HTMLElement; content: HTMLElement; open: (file: File) => Promise<void>; destroy: () => void } {
  const { history, params } = manager

  const tool = (name: Parameters<typeof icon>[0], label: string, run: () => void, iconOnly = false) => {
    const element = el("button", {}, icon(name, 13), ...(iconOnly ? [] : [label]))
    element.type = "button"
    if (iconOnly) {
      element.setAttribute("aria-label", label)
      element.title = label
    }
    element.addEventListener("click", run)
    const show = (enabled = true) => {
      element.disabled = !enabled
      Object.assign(
        element.style,
        button(!enabled),
        iconOnly
          ? { flex: "none", padding: "3px 7px" }
          : { flex: "1 1 0", minWidth: "0", padding: "3px 4px", gap: "4px", fontSize: "12px" },
      )
    }
    show()
    return { element, show }
  }

  const file = el("input")
  file.type = "file"
  file.accept = ".json,application/json"
  file.hidden = true
  const open = async (chosen: File) => {
    try {
      params.fromJSON(await chosen.text())
    } catch (error) {
      console.warn(error)
    }
  }
  file.addEventListener("change", () => {
    const chosen = file.files?.[0]
    file.value = ""
    if (chosen) void open(chosen)
  })

  const undo = tool("undo", "Undo", () => history.undo(), true)
  const redo = tool("redo", "Redo", () => history.redo(), true)
  const load = tool("load", "Load", () => void history.revert())
  const tools = el(
    "div",
    { display: "flex", gap: "4px" },
    undo.element,
    redo.element,
    tool("save", "Save", () => history.save()).element,
    load.element,
    tool("reset", "Reset", () => params.reset()).element,
    tool("file", "Open", () => file.click()).element,
    file,
  )

  const content = el("div", { display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" })
  if (Object.keys(params.schema).length > 0) content.append(tools)

  const summary = el("summary", { margin: "0", cursor: "pointer", color: colors.muted }, "Settings")
  const element = el("details", { padding: "8px 12px 10px", borderTop: `1px solid ${colors.border}` }, summary, content)
  element.className = "canvascraft-settings"

  const show = () => {
    undo.show(history.canUndo)
    redo.show(history.canRedo)
    load.show(history.saved)
  }
  show()

  return { element, content, open, destroy: history.subscribe(show) }
}
