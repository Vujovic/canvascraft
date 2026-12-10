import { createDropdown } from "../dropdown"

import type { Control, ControlContext } from "./types"
import type { SelectParam } from "@canvascraft/core"

/**
 * A dropdown for `param.select`. Options are told apart by their position, so `1` and `"1"` can both be options.
 *
 * @example
 * const control = selectControl(param.select("circle", ["circle", "square"]), context)
 */
export function selectControl(param: SelectParam, context: ControlContext<string | number>): Control<string | number> {
  const dropdown = createDropdown(param.options.map(String), (index) => {
    const option = param.options[index]
    if (option !== undefined) context.set(option)
  })

  const show = (value: string | number) => dropdown.show(param.options.indexOf(value))
  show(param.value)

  return { element: dropdown.element, update: show }
}
