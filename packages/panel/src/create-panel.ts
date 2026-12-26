import { el } from "./dom"
import { createDrop } from "./drop"
import { createExport } from "./export"
import { icon } from "./icons"
import { createKeys } from "./keys"
import { createLook } from "./look"
import { createNotice } from "./notice"
import { createPlayback } from "./playback"
import { createRows } from "./rows"
import { createSettings } from "./settings"
import { colors } from "./theme"

import type { PanelTheme } from "./look"
import type { ContextType, ParamSchema, SketchManager } from "@canvascraft/core"

/** Options for {@link createPanel}. */
export interface PanelOptions {
  /** Where the panel goes. Defaults to the canvas's parent element. */
  parent?: HTMLElement
  /** The heading. Default: `"Controls"`. */
  title?: string
  /**
   * `"auto"` follows the page's colour scheme. A theme picked in the panel wins, and is remembered. Colours can be
   * changed with `--cc-panel-*` custom properties.
   */
  theme?: PanelTheme
  /** Start collapsed to a small + button. Default: `true`. */
  collapsed?: boolean
  /** Gets what an export or recording started from the panel threw. The panel shows it too. Default: `console.error`. */
  onError?: (error: unknown) => void
}

/** A panel made by {@link createPanel}. */
export interface Panel {
  /** The panel's root element. */
  readonly element: HTMLElement
  /** Whether the panel is collapsed to its + button. */
  readonly collapsed: boolean
  /** Collapses the panel to its + button. */
  collapse(): void
  /** Opens the panel. */
  expand(): void
  /** Removes the panel and gives the parent back its old `position`. Safe to call twice. */
  destroy(): void
}

/**
 * Adds a params panel for a sketch. It floats over the top-right corner of the canvas's parent, and works without any
 * framework. If the parent isn't positioned yet, it gets `position: relative` until the panel is destroyed. For sketches
 * with params, a `.json` file saved next to an export can be dropped on the sketch to load it.
 *
 * @example
 * const manager = await createSketch(canvas, sketch)
 * const panel = createPanel(manager, { title: "Grid", collapsed: false })
 * panel.destroy()
 */
export function createPanel<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
  options: PanelOptions = {},
): Panel {
  const { title = "Controls", theme = "auto", collapsed: startCollapsed = true, onError = console.error } = options
  const parent = options.parent ?? manager.props.canvas.parentElement
  if (!parent) throw new Error("[canvascraft] createPanel needs a parent: the canvas isn't in the page yet")

  const element = el("div", {
    position: "absolute",
    top: "12px",
    right: "12px",
    maxWidth: "calc(100% - 24px)",
    maxHeight: "calc(100% - 24px)",
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
    borderRadius: "12px",
    background: colors.background,
    color: colors.text,
    accentColor: colors.accent,
    border: `1px solid ${colors.border}`,
    boxShadow: "0 8px 24px rgb(0 0 0 / 0.18)",
    backdropFilter: "blur(8px)",
    font: "var(--cc-panel-font, 13px/1.5 system-ui, sans-serif)",
  })
  element.className = "canvascraft-panel"

  const heading = el("span", { display: "flex", flex: "1", gap: "8px", alignItems: "center" }, icon("sliders"), title)
  const sign = el("button", {
    display: "flex",
    marginLeft: "auto",
    border: "none",
    background: "none",
    font: "inherit",
    color: colors.muted,
    cursor: "pointer",
  })
  sign.type = "button"
  const keys = createKeys(manager)
  const keysSlot = el("span", { display: "flex" }, keys.button)
  const header = el(
    "div",
    { display: "flex", gap: "8px", alignItems: "center", fontSize: "15px", fontWeight: "600" },
    heading,
    keysSlot,
    sign,
  )
  const rows = createRows(manager)
  const playback = createPlayback(manager)
  const settings = createSettings(manager)
  const notice = createNotice(manager)
  const exports = createExport(manager, {
    onStart: notice.hide,
    onError: (error) => {
      notice.show(error)
      onError(error)
    },
  })
  settings.content.append(exports.element, createLook(element, theme).element)
  const body = el("div", { minHeight: "0", overflowY: "auto" }, rows.element, playback.element, settings.element)
  element.append(header, body, notice.element, keys.list, playback.popup)

  let collapsed = startCollapsed
  const setCollapsed = (value: boolean) => {
    collapsed = value
    element.style.width = collapsed ? "auto" : "320px"
    header.style.padding = collapsed ? "0" : "4px 4px 4px 12px"
    sign.style.padding = collapsed ? "6px 12px" : "6px 8px"
    header.style.borderBottom = collapsed ? "none" : `1px solid ${colors.border}`
    heading.style.display = collapsed ? "none" : "flex"
    keysSlot.style.display = collapsed ? "none" : "flex"
    body.style.display = collapsed ? "none" : ""
    sign.textContent = collapsed ? "+" : "−"
    sign.setAttribute("aria-label", collapsed ? `Open ${title}` : `Collapse ${title}`)
    sign.title = collapsed ? title : ""
    sign.setAttribute("aria-expanded", String(!collapsed))
  }
  sign.addEventListener("click", () => setCollapsed(!collapsed))
  setCollapsed(startCollapsed)

  const oldPosition = parent.style.position
  if (getComputedStyle(parent).position === "static") parent.style.position = "relative"
  parent.append(element)

  const { canvas } = manager.props
  const hasParams = Object.keys(manager.params.schema).length > 0
  const { outline, outlineOffset } = canvas.style
  const highlight = (on: boolean) => {
    canvas.style.outline = on ? `2px solid ${getComputedStyle(element).accentColor}` : outline
    canvas.style.outlineOffset = on ? "-2px" : outlineOffset
  }
  const drop = hasParams
    ? createDrop(canvas.parentElement ?? canvas, (file) => void settings.open(file), highlight)
    : undefined

  let destroyed = false
  return {
    element,
    get collapsed() {
      return collapsed
    },
    collapse: () => setCollapsed(true),
    expand: () => setCollapsed(false),
    destroy: () => {
      if (destroyed) return
      destroyed = true
      rows.destroy()
      playback.destroy()
      settings.destroy()
      keys.destroy()
      exports.destroy()
      notice.destroy()
      drop?.destroy()
      element.remove()
      parent.style.position = oldPosition
    },
  }
}
