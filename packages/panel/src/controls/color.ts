import { color } from "@canvascraft/core"

import { el } from "../dom"
import { icon } from "../icons"
import { colors, field } from "../theme"

import type { Control, ControlContext } from "./types"
import type { ColorParam } from "@canvascraft/core"

/**
 * A swatch that opens the browser's colour picker, plus a text field for any CSS colour. Picking undoes as one step.
 *
 * @example
 * const control = colorControl(param.color("tomato"), context)
 */
export function colorControl(param: ColorParam, context: ControlContext<string>): Control<string> {
  const picker = el("input", {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    margin: "0",
    padding: "0",
    opacity: "0",
    cursor: "pointer",
  })
  picker.type = "color"
  picker.setAttribute("aria-label", "Pick a colour")

  const pipette = icon("pipette", 12)
  pipette.style.filter = "drop-shadow(0 0 1px rgb(0 0 0 / 0.7))"
  const swatch = el(
    "span",
    {
      position: "relative",
      display: "flex",
      alignItems: "center",
      justifyContent: "flex-end",
      width: "40px",
      height: "26px",
      boxSizing: "border-box",
      padding: "0 4px",
      borderRadius: "6px",
      border: `1px solid ${colors.border}`,
      color: "#fff",
    },
    pipette,
    picker,
  )

  const text = el("input", { ...field, width: "96px" })
  text.type = "text"
  text.spellcheck = false

  const show = (value: string) => {
    const hex = color.toHex(value).slice(0, 7)
    swatch.style.background = hex
    picker.value = hex
    text.value = value
  }

  let picking = false
  picker.addEventListener("input", () => {
    if (!picking) context.begin()
    picking = true
    context.set(picker.value)
  })
  picker.addEventListener("change", () => {
    picking = false
    context.end()
  })
  text.addEventListener("change", () => context.set(text.value.trim()))

  show(param.value)
  return { element: el("span", { display: "flex", gap: "6px", alignItems: "center" }, swatch, text), update: show }
}
