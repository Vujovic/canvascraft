import { createDropdown } from "./dropdown"
import { el } from "./dom"
import { colors, group, groupLabel } from "./theme"

/** The panel's colour scheme. `"auto"` follows the page. */
export type PanelTheme = "auto" | "light" | "dark"

type Look = { theme: PanelTheme; accent: string | undefined }

const key = "canvascraft:panel-look"
const themes = ["auto", "light", "dark"] as const
const accents = ["#e11d48", "#f59e0b", "#8b5cf6", "#3b82f6"]

const read = (): Partial<Look> => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") as Partial<Look>
  } catch {
    return {}
  }
}

const write = (look: Look) => {
  try {
    localStorage.setItem(key, JSON.stringify(look))
  } catch {
    return
  }
}

/**
 * The panel's Theme row: Auto, Light or Dark, and an accent colour. The pick is applied to `panel` and remembered in
 * `localStorage` for every panel on the site; `fallback` is the theme until something is picked.
 *
 * @example
 * settings.content.append(createLook(panel, "auto").element)
 */
export function createLook(panel: HTMLElement, fallback: PanelTheme): { element: HTMLElement } {
  const stored = read()
  const look: Look = { theme: stored.theme ?? fallback, accent: stored.accent }

  const dropdown = createDropdown(["Auto", "Light", "Dark"], (index) => {
    look.theme = themes[index] ?? "auto"
    write(look)
    show()
  })
  dropdown.select.setAttribute("aria-label", "Theme")

  const swatches = [undefined, ...accents].map((fill) => {
    const swatch = el("button", {
      width: "18px",
      height: "18px",
      padding: "0",
      borderRadius: "50%",
      background: fill ?? colors.defaultAccent,
      outline: `1px solid ${colors.border}`,
      cursor: "pointer",
    })
    swatch.type = "button"
    swatch.setAttribute("aria-label", fill === undefined ? "Default accent" : `Accent ${fill}`)
    swatch.addEventListener("click", () => {
      look.accent = fill
      write(look)
      show()
    })
    return { fill, swatch }
  })

  const element = el(
    "div",
    group,
    el("span", groupLabel, "Theme"),
    el(
      "div",
      { display: "flex", gap: "8px", alignItems: "center" },
      dropdown.element,
      el("span", { display: "flex", gap: "6px", marginLeft: "auto" }, ...swatches.map((s) => s.swatch)),
    ),
  )

  const show = () => {
    panel.style.colorScheme = look.theme === "auto" ? "" : look.theme
    if (look.accent === undefined) panel.style.removeProperty("--cc-panel-accent-pick")
    else panel.style.setProperty("--cc-panel-accent-pick", look.accent)
    dropdown.show(themes.indexOf(look.theme))
    for (const { fill, swatch } of swatches) {
      swatch.style.border = `2px solid ${fill === look.accent ? colors.text : "transparent"}`
    }
  }

  show()
  return { element }
}
