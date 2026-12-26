import { el } from "./dom"
import { colors } from "./theme"

import type { ContextType, ParamSchema, SketchManager } from "@canvascraft/core"

/** The panel's message line, made by {@link createNotice}. */
export interface Notice {
  element: HTMLElement
  /** Shows what an error or warning says, until it's closed or replaced. */
  show: (problem: unknown) => void
  hide: () => void
  destroy: () => void
}

/**
 * A line at the bottom of the panel that says when an export fails or comes out different than asked for, so nobody has
 * to look in the console. It stays visible when the panel is collapsed. Listens to `manager.onError` and
 * `manager.onWarning`, so it also covers hotkeys.
 *
 * @example
 * const notice = createNotice(manager)
 * notice.show(new Error("Something went wrong"))
 */
export function createNotice<T extends ContextType, P extends ParamSchema>(manager: SketchManager<T, P>): Notice {
  const text = el("span", { flex: "1", minWidth: "0", overflowWrap: "anywhere" })
  text.setAttribute("role", "status")
  const close = el(
    "button",
    { border: "none", background: "none", font: "inherit", color: colors.muted, cursor: "pointer", padding: "0 4px" },
    "×",
  )
  close.type = "button"
  close.setAttribute("aria-label", "Close message")
  const element = el(
    "div",
    {
      display: "none",
      gap: "8px",
      alignItems: "start",
      maxWidth: "320px",
      boxSizing: "border-box",
      padding: "8px 12px",
    },
    text,
    close,
  )
  element.style.borderTop = `1px solid ${colors.border}`
  element.className = "canvascraft-notice"

  const show = (problem: unknown) => {
    text.textContent = (problem instanceof Error ? problem.message : String(problem)).replace("[canvascraft] ", "")
    element.style.display = "flex"
  }
  const hide = () => {
    element.style.display = "none"
    text.textContent = ""
  }
  close.addEventListener("click", hide)

  const stopErrors = manager.onError(show)
  const stopWarnings = manager.onWarning(show)
  return {
    element,
    show,
    hide,
    destroy: () => {
      stopErrors()
      stopWarnings()
    },
  }
}
