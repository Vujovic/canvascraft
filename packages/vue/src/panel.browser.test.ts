import { defineComponent, h, ref, shallowRef } from "vue"
import { afterEach, expect, it, vi } from "vitest"
import { render } from "vitest-browser-vue"

import { defineSketch, param } from "@canvascraft/core"

import Sketch from "./Sketch.vue"
import SketchPanel from "./SketchPanel.vue"

import type { SketchControls, SketchInput } from "./use-sketch"
import type { ContextType, ParamSchema } from "@canvascraft/core"

afterEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

const grid = defineSketch({
  settings: { dimensions: [200, 100] },
  params: { count: param.int(12) },
  sketch: () => () => {},
})

const mount = async (first: SketchInput<ContextType, ParamSchema>, props: Record<string, unknown> = {}) => {
  let api: SketchControls<ParamSchema> | undefined
  const state = { sketch: shallowRef(first), show: ref(true), title: ref("Grid") }
  const App = defineComponent(
    () => () =>
      h("div", { style: "width: 400px; height: 300px" }, [
        state.show.value
          ? h(
              Sketch,
              { sketch: state.sketch.value },
              {
                default: (controls: SketchControls<ParamSchema>) => {
                  api = controls
                  return h(SketchPanel, { controls, title: state.title.value, collapsed: false, ...props })
                },
              },
            )
          : null,
      ]),
  )
  const screen = await render(App)
  const panels = () => screen.container.querySelectorAll<HTMLElement>(".canvascraft-panel")
  await vi.waitFor(() => expect(panels()).toHaveLength(1))
  return { ...state, screen, panels, api: () => api! }
}

it("puts a createPanel panel in the sketch's box once it has loaded, following setParams", async () => {
  const { screen, panels, api } = await mount(grid as unknown as SketchInput<ContextType, ParamSchema>)
  const panel = panels()[0]!

  expect(panel.parentElement).toBe(screen.container.querySelector(".canvascraft"))
  expect(panel.textContent).toMatch(/^Grid−count/)
  api().setParams({ count: 20 })
  await vi.waitFor(() => expect(panel.querySelector("input")!.value).toBe("20"))
})

it("builds a new panel for a new sketch, keeping it open or collapsed", async () => {
  const { sketch, panels } = await mount(grid as unknown as SketchInput<ContextType, ParamSchema>)

  panels()[0]!.querySelector<HTMLButtonElement>("[aria-label='Collapse Grid']")!.click()
  sketch.value = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { size: param.number(1) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  await vi.waitFor(() => expect(panels()[0]!.textContent).not.toContain("count"))
  expect(panels()).toHaveLength(1)
  expect(panels()[0]!.querySelector("[aria-label='Open Grid']")).not.toBeNull()
})

it("follows the title prop, and goes away on unmount", async () => {
  const { title, show, panels } = await mount(grid as unknown as SketchInput<ContextType, ParamSchema>)

  title.value = "Shapes"
  await vi.waitFor(() => expect(panels()[0]!.textContent).toMatch(/^Shapes/))
  expect(panels()).toHaveLength(1)
  show.value = false
  await vi.waitFor(() => expect(panels()).toHaveLength(0))
})

it("emits errors from exports started in the panel", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const errors: unknown[] = []
  const { panels, api } = await mount(grid as unknown as SketchInput<ContextType, ParamSchema>, {
    onError: (error: unknown) => errors.push(error),
  })
  const failure = new Error("nope")
  vi.spyOn(api().manager.value!, "exportFrame").mockRejectedValue(failure)

  panels()[0]!.querySelector<HTMLButtonElement>(".canvascraft-export button")!.click()
  await vi.waitFor(() => expect(errors).toEqual([failure]))
  vi.restoreAllMocks()
})
