import { createRawSnippet } from "svelte"
import { afterEach, expect, it, vi } from "vitest"
import { render } from "vitest-browser-svelte"
import { defineSketch, param } from "@canvascraft/core"

import Harness from "./panel.test.svelte"
import Sketch from "./Sketch.svelte"

import type { SketchInput } from "./use-sketch.svelte.js"
import type { ContextType, NoParams, ParamSchema, SketchFn } from "@canvascraft/core"

afterEach(() => {
  vi.restoreAllMocks()
  sessionStorage.clear()
  localStorage.clear()
  document.body.replaceChildren()
})

const grid = defineSketch({
  settings: { dimensions: [200, 100] },
  params: { count: param.int(12) },
  sketch: () => () => {},
}) as unknown as SketchInput<ContextType, ParamSchema>

const mount = async (onerror?: (error: unknown) => void) => {
  const screen = await render(Harness, { props: { sketch: grid, title: "Grid", onerror } })
  const panels = () => screen.container.querySelectorAll<HTMLElement>(".canvascraft-panel")
  await vi.waitFor(() => expect(panels()).toHaveLength(1))
  return { screen, panels, controls: () => screen.component.controls() }
}

it("puts a createPanel panel in the sketch's box once it has loaded, following setParams", async () => {
  const { screen, panels, controls } = await mount()
  const panel = panels()[0]!

  expect(panel.parentElement).toBe(screen.container.querySelector(".canvascraft"))
  expect(panel.textContent).toMatch(/^Grid−count/)
  controls().setParams({ count: 20 })
  await vi.waitFor(() => expect(panel.querySelector("input")!.value).toBe("20"))
})

it("builds a new panel for a new sketch, keeping it open or collapsed", async () => {
  const { screen, panels } = await mount()

  panels()[0]!.querySelector<HTMLButtonElement>("[aria-label='Collapse Grid']")!.click()
  await screen.rerender({
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- svelte-check needs it; ESLint can't see the .svelte file's props
    sketch: defineSketch({
      settings: { dimensions: [200, 100] },
      params: { size: param.number(1) },
      sketch: () => () => {},
    }) as unknown as SketchInput<ContextType, ParamSchema>,
  })
  await vi.waitFor(() => expect(panels()[0]!.textContent).not.toContain("count"))
  expect(panels()).toHaveLength(1)
  expect(panels()[0]!.querySelector("[aria-label='Open Grid']")).not.toBeNull()
})

it("follows the title prop, and goes away on unmount", async () => {
  const { screen, panels } = await mount()

  await screen.rerender({ title: "Shapes" })
  await vi.waitFor(() => expect(panels()[0]!.textContent).toMatch(/^Shapes/))
  expect(panels()).toHaveLength(1)
  await screen.unmount()
  expect(panels()).toHaveLength(0)
})

it("calls onerror for exports started in the panel", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const errors: unknown[] = []
  const { panels, controls } = await mount((error) => void errors.push(error))
  const failure = new Error("nope")
  const manager = controls().manager
  if (!manager) throw new Error("the sketch hasn't loaded")
  vi.spyOn(manager, "exportFrame").mockRejectedValue(failure)

  panels()[0]!.querySelector<HTMLButtonElement>(".canvascraft-export button")!.click()
  await vi.waitFor(() => expect(errors).toEqual([failure]))
})

it("shows the panel only with the panel prop, next to children", async () => {
  const sketch: SketchFn = () => () => {}
  const children = createRawSnippet(() => ({ render: () => `<span class="mine">mine</span>` }))
  const show = async (panel: boolean, withChildren = false) => {
    const target = document.createElement("div")
    target.style.cssText = "width: 400px; height: 300px"
    document.body.append(target)
    const screen = await render(Sketch<"2d", NoParams>, {
      props: { sketch, panel, children: withChildren ? children : undefined },
      target,
    })
    await new Promise((resolve) => setTimeout(resolve, 50))
    const found = {
      panel: screen.container.querySelector(".canvascraft-panel"),
      mine: screen.container.querySelector(".mine"),
    }
    await screen.unmount()
    return found
  }

  expect((await show(false)).panel).toBeNull()
  expect((await show(true)).panel).not.toBeNull()
  const both = await show(true, true)
  expect(both.panel).not.toBeNull()
  expect(both.mine).not.toBeNull()
})
