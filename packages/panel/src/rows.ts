import { el } from "./dom"
import { colors } from "./theme"

import { booleanControl } from "./controls/boolean"
import { colorControl } from "./controls/color"
import { numberControl } from "./controls/number"
import { seedControl } from "./controls/seed"
import { selectControl } from "./controls/select"
import { textControl } from "./controls/text"
import { vec2Control } from "./controls/vec2"

import type { Control, ControlContext } from "./controls/types"
import type { ContextType, Param, ParamSchema, ParamStore, ParamValues, SketchManager } from "@canvascraft/core"

const controlFor = (param: Param, context: ControlContext<unknown>): Control<never> => {
  switch (param.kind) {
    case "number":
    case "int":
      return numberControl(param, context)
    case "boolean":
      return booleanControl(param, context)
    case "select":
      return selectControl(param, context)
    case "color":
      return colorControl(param, context)
    case "seed":
      return seedControl(param, context)
    case "text":
      return textControl(param, context)
    case "vec2":
      return vec2Control(param, context)
  }
}

/**
 * The panel's param rows: a label and a control for each param. Controls show what the store holds, also after
 * undo, a reset or a change from code.
 *
 * @example
 * body.append(createRows(manager).element)
 */
export function createRows<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
): { element: HTMLElement; destroy: () => void } {
  const store = manager.params as unknown as ParamStore<ParamSchema>
  const element = el("div")
  element.className = "canvascraft-params"
  const controls = new Map<string, Control<unknown>>()

  for (const [key, param] of Object.entries(store.schema)) {
    const context: ControlContext<unknown> = {
      set: (value) => {
        try {
          store.set({ [key]: value } as Partial<ParamValues<ParamSchema>>)
        } catch (error) {
          console.warn(error)
        }
        controls.get(key)?.update(store.values[key])
      },
      begin: () => manager.history.begin(),
      end: () => manager.history.end(),
    }
    const control = controlFor(param, context)

    control.update(store.values[key] as never)
    element.append(
      el(
        "div",
        {
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          padding: "6px 12px",
          borderTop: controls.size === 0 ? "none" : `1px solid ${colors.border}`,
        },
        el("span", {}, param.label ?? key),
        control.element,
      ),
    )
    controls.set(key, control)
  }

  const unsubscribe = store.subscribe((values) => {
    for (const [key, control] of controls) control.update(values[key])
  })

  return { element, destroy: unsubscribe }
}
