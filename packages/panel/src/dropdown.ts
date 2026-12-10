import { el } from "./dom"
import { icon } from "./icons"
import { colors, field } from "./theme"

/** A dropdown made by {@link createDropdown}. */
export interface Dropdown {
  /** The dropdown, ready to place. */
  readonly element: HTMLElement
  /** The `<select>` inside, for labels and ARIA attributes. */
  readonly select: HTMLSelectElement
  /** Shows the option at `index` as chosen. */
  show(index: number): void
}

/**
 * A native `<select>` styled like the panel's fields, with a chevron. `onChoose` gets the picked option's index.
 *
 * @example
 * const dropdown = createDropdown(["PNG", "JPEG"], (index) => console.log(index))
 */
export function createDropdown(options: readonly string[], onChoose: (index: number) => void): Dropdown {
  const select = el("select", { ...field, appearance: "none", paddingRight: "24px", cursor: "pointer", width: "100%" })
  select.append(...options.map((option) => el("option", {}, option)))
  select.addEventListener("change", () => onChoose(select.selectedIndex))

  const chevron = el(
    "span",
    { position: "absolute", right: "6px", display: "flex", color: colors.muted, pointerEvents: "none" },
    icon("chevron", 14),
  )
  const element = el("span", { position: "relative", display: "inline-flex", alignItems: "center" }, select, chevron)

  return { element, select, show: (index) => void (select.selectedIndex = index) }
}
