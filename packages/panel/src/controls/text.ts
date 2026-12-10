import { el } from "../dom"
import { field } from "../theme"

import type { Control, ControlContext } from "./types"
import type { TextParam } from "@canvascraft/core"

/**
 * A text field for `param.text`, or a three-row text area with `multiline: true`. Sets the param when the field loses
 * focus or Enter is pressed, not on every key.
 *
 * @example
 * const control = textControl(param.text("Hello", { multiline: true }), context)
 */
export function textControl(param: TextParam, context: ControlContext<string>): Control<string> {
  const input = param.multiline
    ? Object.assign(el("textarea", { ...field, width: "160px", resize: "vertical" }), { rows: 3 })
    : Object.assign(el("input", { ...field, width: "160px" }), { type: "text" })
  input.addEventListener("change", () => context.set(input.value))

  const show = (value: string) => void (input.value = value)
  show(param.value)
  return { element: input, update: show }
}
