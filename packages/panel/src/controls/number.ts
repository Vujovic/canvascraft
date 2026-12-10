import { el } from "../dom"
import { field } from "../theme"

import type { Control, ControlContext } from "./types"
import type { IntParam, NumberParam } from "@canvascraft/core"

const stepFor = (param: NumberParam | IntParam, ranged: boolean) => {
  if (param.step !== undefined) return String(param.step)
  if (param.kind === "int") return "1"
  return ranged ? String((param.max! - param.min!) / 100) : "any"
}

/**
 * A slider and a number field for `param.number` and `param.int`. The slider only shows when both `min` and `max` are
 * set. A slider drag undoes as one step, and an empty or invalid entry puts the last value back.
 *
 * @example
 * const control = numberControl(param.number(0.5, { min: 0, max: 1 }), context)
 */
export function numberControl(param: NumberParam | IntParam, context: ControlContext<number>): Control<number> {
  const ranged = param.min !== undefined && param.max !== undefined
  const step = stepFor(param, ranged)

  const input = (type: "range" | "number") => {
    const element = el("input")
    element.type = type
    element.step = step
    if (param.min !== undefined) element.min = String(param.min)
    if (param.max !== undefined) element.max = String(param.max)
    return element
  }

  const number = input("number")
  Object.assign(number.style, field, { width: "64px" })

  const element = el("span", { display: "flex", gap: "6px", alignItems: "center" })
  const slider = ranged ? input("range") : undefined
  if (slider) {
    slider.style.width = "100px"
    element.append(slider)
  }
  element.append(number)

  let current = param.value
  const show = (value: number) => {
    current = value
    number.value = String(value)
    if (slider) slider.value = String(value)
  }

  const read = (event: Event) => {
    const text = (event.target as HTMLInputElement).value.trim()
    const next = Number(text)
    if (text !== "" && Number.isFinite(next)) context.set(next)
    else show(current)
  }

  number.addEventListener("change", read)
  slider?.addEventListener("pointerdown", context.begin)
  slider?.addEventListener("pointerup", context.end)
  slider?.addEventListener("input", read)
  slider?.addEventListener("change", context.end)

  return { element, update: show }
}
