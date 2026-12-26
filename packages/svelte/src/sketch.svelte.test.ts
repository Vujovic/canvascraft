import { createRawSnippet, flushSync } from "svelte"
import { afterEach, expect, it, vi } from "vitest"
import { render } from "vitest-browser-svelte"

import Sketch from "./Sketch.svelte"

import type { SketchControls } from "./use-sketch.svelte.js"
import type { NoParams, SketchFn, SketchManager } from "@canvascraft/core"
import type { ComponentProps } from "svelte"

const fixed = { dimensions: [200, 100], pixelRatio: 1 } as const

const Sketch2d = Sketch<"2d", NoParams>

const box = () => {
  const target = document.createElement("div")
  target.style.cssText = "width: 400px; height: 300px"
  document.body.append(target)
  return target
}

const show = (props: ComponentProps<typeof Sketch2d>) => render(Sketch2d, { props, target: box() })

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  document.body.replaceChildren()
})

it("creates the sketch, calls onready and exposes the controls", async () => {
  const ready: SketchManager[] = []
  const screen = await show({ sketch: () => () => {}, settings: fixed, onready: (manager) => void ready.push(manager) })

  await vi.waitFor(() => expect(ready).toHaveLength(1))
  expect(screen.component.controls.manager).toBe(ready[0])
  expect(screen.container.querySelector("canvas")!.width).toBe(200)
})

it("gives the children snippet the controls", async () => {
  const children = createRawSnippet((controls: () => SketchControls) => ({
    render: () => `<p class="size"></p>`,
    setup: (element) => {
      $effect(() => void (element.textContent = `${controls().state.width}x${controls().state.height}`))
    },
  }))
  const screen = await show({ sketch: () => () => {}, settings: fixed, children })

  await vi.waitFor(() => expect(screen.container.querySelector(".size")!.textContent).toBe("200x100"))
})

it("applies new settings and gives a new context a new canvas", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
  const sketch: SketchFn<"2d" | "webgl2"> = () => () => {}
  const screen = await render(Sketch<"2d" | "webgl2", NoParams>, { props: { sketch, settings: fixed }, target: box() })
  const first = screen.container.querySelector("canvas")!
  await vi.waitFor(() => expect(screen.component.controls.manager).toBeDefined())

  await screen.rerender({ settings: { dimensions: [300, 150], pixelRatio: 1 } })
  await vi.waitFor(() => expect(first.width).toBe(300))

  await screen.rerender({ settings: { ...fixed, context: "webgl2" } })
  flushSync()
  const second = screen.container.querySelector("canvas")!
  expect(second).not.toBe(first)
  await vi.waitFor(() =>
    expect(screen.component.controls.manager?.props.context).toBeInstanceOf(WebGL2RenderingContext),
  )
  expect(warn).not.toHaveBeenCalled()
})

it("calls onerror for load errors and export errors from hotkeys", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const errors: unknown[] = []
  const problem = new Error("boom")
  const broken = await show({
    sketch: () => {
      throw problem
    },
    settings: fixed,
    onerror: (error) => void errors.push(error),
  })
  await vi.waitFor(() => expect(errors).toEqual([problem]))
  await broken.unmount()

  const svgSketch: SketchFn =
    () =>
    ({ context }) =>
      void context.createConicGradient(0, 0, 0)
  await show({
    sketch: svgSketch,
    settings: { ...fixed, encoding: "image/svg+xml" },
    onerror: (error) => void errors.push(error),
  })
  await new Promise((resolve) => setTimeout(resolve, 50))
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", code: "KeyE", ctrlKey: true }))
  await vi.waitFor(() => expect(errors).toHaveLength(2))
  expect((errors[1] as Error).name).toBe("SvgExportError")
})

it("unloads the sketch on unmount", async () => {
  const unload = vi.fn()
  const screen = await show({ sketch: () => ({ render: () => {}, unload }), settings: fixed })
  await vi.waitFor(() => expect(screen.component.controls.manager).toBeDefined())

  await screen.unmount()
  await vi.waitFor(() => expect(unload).toHaveBeenCalledOnce())
})
