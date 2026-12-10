import { defineComponent, h, ref, shallowRef, watchEffect } from "vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-vue"

import { defineSketch, param } from "@canvascraft/core"
import Sketch from "./Sketch.vue"

import type { ContextType, ParamSchema, SketchFn, SketchSettings } from "@canvascraft/core"
import type { SketchControls as Controls, SketchInput } from "./use-sketch"

const mount = async (sketch: SketchFn, settings: SketchSettings) => {
  const state = { sketch: shallowRef(sketch), settings: ref(settings), show: ref(true) }
  const App = defineComponent(
    () => () =>
      h("div", { style: "width: 400px; height: 300px" }, [
        state.show.value
          ? h(Sketch, {
              // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- vue-tsc needs it; ESLint can't see Sketch.vue's generic props
              sketch: state.sketch.value as SketchFn<ContextType>,
              settings: state.settings.value,
            })
          : null,
      ]),
  )
  const screen = await render(App)
  const canvas = () => screen.container.querySelector("canvas")!
  return { ...state, screen, canvas }
}

const fixed = { dimensions: [200, 100], pixelRatio: 1 } as const

afterEach(() => sessionStorage.clear())

it("redraws when a ref read during render changes", async () => {
  const count = ref(0)
  let seen = -1
  await mount(() => () => void (seen = count.value), fixed)

  await vi.waitFor(() => expect(seen).toBe(0))
  count.value = 5
  await vi.waitFor(() => expect(seen).toBe(5))
})

it("applies new settings", async () => {
  const { settings, canvas } = await mount(() => () => {}, fixed)
  await vi.waitFor(() => expect(canvas().width).toBe(200))

  settings.value = { dimensions: [300, 150], pixelRatio: 1 }
  await vi.waitFor(() => expect([canvas().width, canvas().height]).toEqual([300, 150]))
})

it("reloads when the sketch changes and unloads on unmount", async () => {
  const unloads: string[] = []
  const make =
    (name: string): SketchFn =>
    () => ({ render: () => {}, unload: () => void unloads.push(name) })
  const { sketch, show } = await mount(make("a"), fixed)

  await vi.waitFor(() => expect(unloads).toEqual([]))
  sketch.value = make("b")
  await vi.waitFor(() => expect(unloads).toEqual(["a"]))
  show.value = false
  await vi.waitFor(() => expect(unloads).toEqual(["a", "b"]))
})

it("applies a sketch swapped while the first one is still loading", async () => {
  const loads: string[] = []
  const slow: SketchFn = async () => {
    await new Promise((r) => setTimeout(r, 50))
    loads.push("slow")
    return () => {}
  }
  const fast: SketchFn = () => {
    loads.push("fast")
    return () => {}
  }

  const { sketch } = await mount(slow, fixed)
  sketch.value = fast
  await vi.waitFor(() => expect(loads).toEqual(["slow", "fast"]))
})

describe("params", () => {
  const define = (onSetup = () => {}, seen: number[] = []) =>
    defineSketch({
      settings: fixed,
      params: { size: param.number(1, { min: 0, max: 10 }), count: param.int(3, { reload: true }) },
      sketch: () => {
        onSetup()
        return ({ params }) => void seen.push(params.size)
      },
    })

  const mountDefinition = async (definition: ReturnType<typeof define>) => {
    const definitionRef = shallowRef(definition)
    let api: Controls<typeof definition.params> | undefined
    const App = defineComponent(
      () => () =>
        h("div", { style: "width: 400px; height: 300px" }, [
          h(
            Sketch,
            {
              sketch: definitionRef.value as unknown as SketchInput<ContextType, ParamSchema>,
            },
            { default: (controls: Controls<typeof definition.params>) => void (api = controls) },
          ),
        ]),
    )
    await render(App)
    await vi.waitFor(() => expect(api).toBeDefined())
    return { definition: definitionRef, api: () => api! }
  }

  it("exposes reactive params that start from the defaults", async () => {
    const { api } = await mountDefinition(define())
    expect(api().params).toEqual({ size: 1, count: 3 })
    expect(api().schema.size).toMatchObject({ kind: "number", value: 1, max: 10 })
  })

  it("setParams renders with the new value, and reload params run setup again", async () => {
    let setups = 0
    const seen: number[] = []
    const { api } = await mountDefinition(define(() => setups++, seen))
    await vi.waitFor(() => expect(setups).toBe(1))

    api().setParams({ size: 20 })
    await vi.waitFor(() => expect(seen.at(-1)).toBe(10))
    expect(api().params.size).toBe(10)

    api().setParams({ count: 4 })
    await vi.waitFor(() => expect(setups).toBe(2))
  })

  it("keeps matching values when the params schema changes", async () => {
    const { api, definition } = await mountDefinition(define())
    await vi.waitFor(() => expect(api().params.size).toBe(1))
    api().setParams({ size: 5 })

    definition.value = defineSketch({
      settings: fixed,
      params: { size: param.number(1, { min: 0, max: 10 }), color: param.color("red") },
      sketch: () => () => {},
    }) as unknown as ReturnType<typeof define>
    await vi.waitFor(() => expect(api().params).toEqual({ size: 5, color: "red" }))
    expect(Object.keys(api().schema)).toEqual(["size", "color"])
    expect(api().schema).toMatchObject({ color: { kind: "color" } })
  })

  it("history groups changes into one undo step", async () => {
    const { api } = await mountDefinition(define())
    await vi.waitFor(() => expect(api().params.size).toBe(1))

    api().history.begin()
    api().setParams({ size: 4 })
    api().setParams({ size: 5 })
    api().history.end()
    api().history.undo()
    await vi.waitFor(() => expect(api().params.size).toBe(1))
    api().history.redo()
    await vi.waitFor(() => expect(api().params.size).toBe(5))
  })

  it("state.hotkeys shows the keys in use", async () => {
    const { api } = await mountDefinition(
      defineSketch({ ...define(), settings: { ...fixed, hotkeys: { togglePlay: "p", record: false } } }),
    )
    await vi.waitFor(() => expect(api().state.hotkeys).toMatchObject({ togglePlay: "p", record: false, undo: "mod+z" }))
  })

  it("history flags are reactive", async () => {
    const { api } = await mountDefinition(define())
    await vi.waitFor(() => expect(api().params.size).toBe(1))
    const seen: string[] = []
    const { canUndo, canRedo, saved } = api().history
    expect([canUndo, canRedo, saved]).toEqual([false, false, false])
    watchEffect(() => seen.push(`${api().history.canUndo} ${api().history.canRedo} ${api().history.saved}`))

    api().setParams({ size: 2 })
    await vi.waitFor(() => expect(seen.at(-1)).toBe("true false false"))
    api().history.undo()
    await vi.waitFor(() => expect(seen.at(-1)).toBe("false true false"))
    api().history.save()
    await vi.waitFor(() => expect(seen.at(-1)).toBe("false true true"))
  })

  it("starts from values kept from the last visit", async () => {
    const first = await mountDefinition(define())
    await vi.waitFor(() => expect(first.api().params.size).toBe(1))
    first.api().setParams({ size: 7 })
    document.body.replaceChildren()

    const { api } = await mountDefinition(define())
    await vi.waitFor(() => expect(api().params.size).toBe(7))
  })
})

it("emits export errors from hotkeys and controls", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const errors: unknown[] = []
  const svgSketch: SketchFn =
    () =>
    ({ context }) =>
      void context.createConicGradient(0, 0, 0)
  const App = defineComponent(
    () => () =>
      h("div", { style: "width: 400px; height: 300px" }, [
        h(Sketch, {
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- vue-tsc needs it; ESLint can't see Sketch.vue's generic props
          sketch: svgSketch as SketchFn<ContextType>,
          settings: { ...fixed, encoding: "image/svg+xml" } as const,
          onError: (error: unknown) => errors.push(error),
        }),
      ]),
  )
  await render(App)
  await new Promise((resolve) => setTimeout(resolve, 50))

  window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", code: "KeyE", ctrlKey: true }))
  await vi.waitFor(() => expect(errors).toHaveLength(1))
  expect((errors[0] as Error).name).toBe("SvgExportError")
  vi.restoreAllMocks()
})

it("shows the panel only with the panel prop, next to slot content", async () => {
  const sketch: SketchFn = () => () => {}
  const mountWith = async (props: Record<string, unknown>, slot?: () => unknown) => {
    const App = defineComponent(
      () => () =>
        h("div", { style: "width: 400px; height: 300px" }, [
          // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion -- vue-tsc needs it; ESLint can't see Sketch.vue's generic props
          h(Sketch, { sketch: sketch as SketchFn<ContextType>, ...props }, slot ? { default: slot } : undefined),
        ]),
    )
    const screen = await render(App)
    await new Promise((resolve) => setTimeout(resolve, 50))
    return {
      panel: screen.container.querySelector(".canvascraft-panel"),
      mine: screen.container.querySelector(".mine"),
    }
  }

  expect((await mountWith({})).panel).toBeNull()
  document.body.replaceChildren()
  expect((await mountWith({ panel: true })).panel).not.toBeNull()
  document.body.replaceChildren()
  const both = await mountWith({ panel: true }, () => h("span", { class: "mine" }, "mine"))
  expect(both.panel).not.toBeNull()
  expect(both.mine).not.toBeNull()
})
