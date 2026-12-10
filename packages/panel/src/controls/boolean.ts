import { el } from "../dom"
import { colors } from "../theme"

import type { Control, ControlContext } from "./types"
import type { BooleanParam } from "@canvascraft/core"

/**
 * A toggle switch for `param.boolean`: a real checkbox with `role="switch"`, drawn as a track and a knob.
 *
 * @example
 * const control = booleanControl(param.boolean(true), context)
 */
export function booleanControl(param: BooleanParam, context: ControlContext<boolean>): Control<boolean> {
  const knob = el("span", {
    position: "absolute",
    top: "2px",
    width: "14px",
    height: "14px",
    borderRadius: "50%",
    transition: "left 0.15s",
    pointerEvents: "none",
  })
  const box = el("input", {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    margin: "0",
    opacity: "0",
    cursor: "pointer",
  })
  box.type = "checkbox"
  box.setAttribute("role", "switch")
  box.addEventListener("change", () => context.set(box.checked))

  const element = el(
    "span",
    {
      position: "relative",
      display: "inline-block",
      flex: "none",
      width: "36px",
      height: "20px",
      borderRadius: "10px",
      boxSizing: "border-box",
      transition: "background 0.15s",
    },
    knob,
    box,
  )

  const show = (value: boolean) => {
    box.checked = value
    element.style.background = value ? colors.accent : colors.field
    element.style.border = `1px solid ${value ? "transparent" : colors.border}`
    knob.style.left = value ? "18px" : "2px"
    knob.style.background = value ? "#fff" : colors.muted
  }
  show(param.value)

  return { element, update: show }
}
