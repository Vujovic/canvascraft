import { afterEach, expect, it, vi } from "vitest"

import { createSketch } from "./create-sketch"

const mount = () => {
  const parent = document.createElement("div")
  parent.style.cssText = "width: 400px; height: 300px"
  const canvas = document.createElement("canvas")
  parent.append(canvas)
  document.body.append(parent)
  return canvas
}

const move = (canvas: HTMLCanvasElement, u: number, v: number, buttons = 0) => {
  const rect = canvas.getBoundingClientRect()
  const init = { clientX: rect.left + u * rect.width, clientY: rect.top + v * rect.height, buttons, isPrimary: true }
  canvas.dispatchEvent(new PointerEvent("pointermove", init))
}

const leave = (canvas: HTMLCanvasElement) => canvas.dispatchEvent(new PointerEvent("pointerleave", { isPrimary: true }))

afterEach(() => document.body.replaceChildren())

it("starts in the middle, outside the canvas", async () => {
  const manager = await createSketch(mount(), () => () => {}, { dimensions: [20, 10], units: "cm" })
  expect(manager.props.pointer).toEqual({ x: 10, y: 5, inside: false, down: false })
  manager.destroy()
})

it("gives the position in sketch units and tracks the button", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {}, { dimensions: [20, 10], units: "cm" })

  move(canvas, 0.25, 0.5, 1)
  expect(manager.props.pointer.x).toBeCloseTo(5)
  expect(manager.props.pointer.y).toBeCloseTo(5)
  expect(manager.props.pointer).toMatchObject({ inside: true, down: true })

  leave(canvas)
  expect(manager.props.pointer).toMatchObject({ inside: false, down: false })
  expect(manager.props.pointer.x).toBeCloseTo(5)
  manager.destroy()
})

it("redraws a still sketch only when its render reads the pointer", async () => {
  const canvas = mount()
  let reads = 0
  let ignores = 0
  const reader = await createSketch(
    canvas,
    () =>
      ({ pointer }) =>
        void (reads += pointer.x >= 0 ? 1 : 0),
  )
  const other = await createSketch(mount(), () => () => void ignores++)
  await new Promise((r) => setTimeout(r, 50)) // let the first resizes settle
  const [readsBefore, ignoresBefore] = [reads, ignores]

  move(canvas, 0.5, 0.5)
  move(other.props.canvas, 0.5, 0.5)
  await vi.waitFor(() => expect(reads).toBe(readsBefore + 1))
  await new Promise((r) => setTimeout(r, 50))
  expect(ignores).toBe(ignoresBefore)

  reader.destroy()
  other.destroy()
})

it("stops listening when destroyed", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {})
  manager.destroy()
  move(canvas, 0.1, 0.1)
  expect(manager.props.pointer.inside).toBe(false)
})
