import { randomSeed } from "@canvascraft/core"

import { el } from "../dom"
import { icon } from "../icons"
import { button, field } from "../theme"

import type { Control, ControlContext } from "./types"
import type { SeedParam } from "@canvascraft/core"

/**
 * A number field and a Random button for `param.seed`. An empty or invalid entry puts the last seed back.
 *
 * @example
 * const control = seedControl(param.seed(42), context)
 */
export function seedControl(param: SeedParam, context: ControlContext<number>): Control<number> {
  const input = el("input", { ...field, width: "72px" })
  input.type = "number"
  input.step = "1"

  const random = el("button", button(), icon("shuffle", 14), "Random")
  random.type = "button"
  random.addEventListener("click", () => context.set(Number(randomSeed())))

  let current = param.value
  const show = (value: number) => {
    current = value
    input.value = String(value)
  }

  input.addEventListener("change", () => {
    const text = input.value.trim()
    const next = Number(text)
    if (text !== "" && Number.isFinite(next)) context.set(next)
    else show(current)
  })

  show(param.value)
  return { element: el("span", { display: "flex", gap: "6px", alignItems: "center" }, input, random), update: show }
}
