import { afterEach, expect, it, vi } from "vitest"

import { createSketch, defineSketch, param } from "@canvascraft/core"

import { createPanel } from "./create-panel"

const definition = defineSketch({
  settings: { name: "drop" },
  params: { count: param.int(3) },
  sketch: () => () => {},
})

const mount = () => {
  const parent = document.createElement("div")
  const canvas = document.createElement("canvas")
  parent.append(canvas)
  document.body.append(parent)
  return canvas
}

const drag = (
  type: "dragover" | "dragleave" | "drop",
  target: HTMLElement,
  fill: (transfer: DataTransfer) => void,
  relatedTarget?: Element,
) => {
  const dataTransfer = new DataTransfer()
  fill(dataTransfer)
  const event = new DragEvent(type, { dataTransfer, relatedTarget, bubbles: true, cancelable: true })
  target.dispatchEvent(event)
  return event
}

const json = (count: number, name = "sketch.json") => new File([JSON.stringify({ time: 0, params: { count } })], name)

afterEach(() => {
  document.body.replaceChildren()
  sessionStorage.clear()
  localStorage.clear()
})

it("loads a params file dropped on the sketch, as one undo step", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, definition)
  createPanel(manager)

  expect(drag("dragover", canvas, (t) => t.items.add(json(9))).defaultPrevented).toBe(true)
  expect(drag("drop", canvas, (t) => t.items.add(json(9))).defaultPrevented).toBe(true)
  await vi.waitFor(() => expect(manager.params.values.count).toBe(9))
  manager.history.undo()
  expect(manager.params.values.count).toBe(3)
  manager.destroy()
})

it("finds the params file next to an image, and ignores other files", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, definition)
  createPanel(manager)
  const fromJSON = vi.spyOn(manager.params, "fromJSON")
  const image = new File(["x"], "sketch.png", { type: "image/png" })

  expect(drag("drop", canvas, (t) => t.items.add(image)).defaultPrevented).toBe(true)
  drag("drop", canvas, (t) => {
    t.items.add(image)
    t.items.add(json(7))
  })
  await vi.waitFor(() => expect(manager.params.values.count).toBe(7))
  expect(fromJSON).toHaveBeenCalledTimes(1)
  manager.destroy()
})

it("leaves dragged text alone", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, definition)
  createPanel(manager)

  expect(drag("dragover", canvas, (t) => t.setData("text/plain", "hi")).defaultPrevented).toBe(false)
  expect(drag("drop", canvas, (t) => t.setData("text/plain", "hi")).defaultPrevented).toBe(false)
  manager.destroy()
})

it("does nothing without params, or after destroy", async () => {
  const plain = mount()
  const still = await createSketch(plain, () => () => {})
  createPanel(still)
  expect(drag("dragover", plain, (t) => t.items.add(json(9))).defaultPrevented).toBe(false)

  const canvas = mount()
  const manager = await createSketch(canvas, definition)
  createPanel(manager).destroy()
  expect(drag("dragover", canvas, (t) => t.items.add(json(9))).defaultPrevented).toBe(false)
  still.destroy()
  manager.destroy()
})

it("outlines the canvas while a file is over the sketch", async () => {
  const canvas = mount()
  canvas.style.outline = "red solid 1px"
  const before = canvas.style.outline
  const manager = await createSketch(canvas, definition)
  const panel = createPanel(manager)
  panel.element.style.setProperty("--cc-panel-accent", "rgb(1, 2, 3)")
  const file = (t: DataTransfer) => void t.items.add(json(9))

  drag("dragover", canvas, (t) => t.setData("text/plain", "hi"))
  expect(canvas.style.outline).toBe(before)
  drag("dragover", canvas, file)
  expect(canvas.style.outlineColor).toBe("rgb(1, 2, 3)")
  drag("dragleave", canvas, file, panel.element)
  expect(canvas.style.outlineColor).toBe("rgb(1, 2, 3)")
  drag("dragleave", canvas, file, document.body)
  expect(canvas.style.outline).toBe(before)
  drag("dragover", canvas, file)
  drag("drop", canvas, file)
  expect(canvas.style.outline).toBe(before)
  drag("dragover", canvas, file)
  panel.destroy()
  expect(canvas.style.outline).toBe(before)
  manager.destroy()
})
