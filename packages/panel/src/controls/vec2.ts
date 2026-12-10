import { el } from "../dom"
import { colors, field } from "../theme"

import type { Control, ControlContext } from "./types"
import type { Vec2Param } from "@canvascraft/core"

type Point = [x: number, y: number]

/**
 * X and Y fields for `param.vec2`, plus a pad to drag the point when both `min` and `max` are set. Y grows downwards,
 * like on the canvas. A drag undoes as one step.
 *
 * @example
 * const control = vec2Control(param.vec2([0.5, 0.5], { min: 0, max: 1 }), context)
 */
export function vec2Control(param: Vec2Param, context: ControlContext<Point>): Control<Point> {
  const min = param.min ?? 0
  const span = (param.max ?? 1) - min
  const percent = (v: number) => `${((v - min) / span) * 100}%`

  const dot = el("span", {
    position: "absolute",
    width: "10px",
    height: "10px",
    margin: "-5px 0 0 -5px",
    borderRadius: "50%",
    background: colors.accent,
    pointerEvents: "none",
  })
  const pad = el(
    "span",
    {
      position: "relative",
      flex: "none",
      width: "64px",
      height: "64px",
      boxSizing: "border-box",
      borderRadius: "8px",
      background: colors.field,
      border: `1px solid ${colors.border}`,
      touchAction: "none",
      cursor: "crosshair",
      overflow: "hidden",
    },
    el("span", { position: "absolute", left: "50%", top: "0", bottom: "0", borderLeft: `1px solid ${colors.border}` }),
    el("span", { position: "absolute", top: "50%", left: "0", right: "0", borderTop: `1px solid ${colors.border}` }),
    dot,
  )

  const drag = (event: PointerEvent) => {
    if (event.type === "pointerdown") {
      pad.setPointerCapture(event.pointerId)
      context.begin()
    } else if (!pad.hasPointerCapture(event.pointerId)) {
      return
    }
    const box = pad.getBoundingClientRect()
    const at = (offset: number, size: number) => min + Math.min(Math.max(offset / size, 0), 1) * span
    context.set([at(event.clientX - box.left, box.width), at(event.clientY - box.top, box.height)])
  }
  pad.addEventListener("pointerdown", drag)
  pad.addEventListener("pointermove", drag)
  pad.addEventListener("pointerup", context.end)
  pad.addEventListener("pointercancel", context.end)

  let current = param.value
  const fields = ([0, 1] as const).map((index) => {
    const input = el("input", {
      flex: "1",
      minWidth: "0",
      padding: "0",
      border: "none",
      background: "none",
      font: "inherit",
      color: "inherit",
    })
    input.type = "number"
    input.step = param.step === undefined ? "any" : String(param.step)
    input.setAttribute("aria-label", index === 0 ? "X" : "Y")
    input.addEventListener("change", () => {
      const text = input.value.trim()
      const next = Number(text)
      if (text === "" || !Number.isFinite(next)) return show(current)
      context.set(index === 0 ? [next, current[1]] : [current[0], next])
    })
    const label = el(
      "label",
      { ...field, display: "flex", alignItems: "center", gap: "4px", width: "80px", boxSizing: "border-box" },
      el("span", { color: colors.muted }, index === 0 ? "X:" : "Y:"),
      input,
    )
    return { input, label }
  })

  const show = (value: Point) => {
    current = value
    fields.forEach(({ input }, index) => (input.value = String(value[index])))
    dot.style.left = percent(value[0])
    dot.style.top = percent(value[1])
  }

  const element = el("span", { display: "flex", gap: "6px", alignItems: "center" })
  if (param.min !== undefined && param.max !== undefined) element.append(pad)
  element.append(el("span", { display: "flex", flexDirection: "column", gap: "4px" }, ...fields.map((f) => f.label)))

  show(param.value)
  return { element, update: show }
}
