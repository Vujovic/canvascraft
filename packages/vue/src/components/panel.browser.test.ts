import { defineComponent, h, nextTick } from "vue"
import { afterEach, describe, expect, it, vi } from "vitest"
import { render } from "vitest-browser-vue"

import { defineSketch, param } from "@canvascraft/core"
import type { ContextType, ParamSchema } from "@canvascraft/core"
import type { SketchControls, SketchInput } from "../composables/use-sketch"

import Sketch from "./Sketch.vue"
import SketchPanel from "./SketchPanel.vue"

afterEach(() => {
  sessionStorage.clear()
  localStorage.clear()
})

const mount = async (sketch: SketchInput<ContextType, ParamSchema>) => {
  let api: SketchControls<ParamSchema> | undefined
  const App = defineComponent(
    () => () =>
      h("div", { style: "width: 400px; height: 300px" }, [
        h(
          Sketch,
          { sketch },
          {
            default: (controls: SketchControls<ParamSchema>) => {
              api = controls
              return h(SketchPanel, { controls, collapsed: false })
            },
          },
        ),
      ]),
  )
  const screen = await render(App)
  await vi.waitFor(() => expect(api).toBeDefined())
  return { screen, api: () => api! }
}

it("lists each param's label and value, and follows changes", async () => {
  const grid = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { count: param.int(12), tint: param.color("tomato", { label: "Colour" }) },
    sketch: () => () => {},
  })
  const { screen, api } = await mount(grid as unknown as SketchInput<ContextType, ParamSchema>)

  const panel = () => screen.container.querySelector(".canvascraft-panel")!
  await vi.waitFor(() =>
    expect(panel().textContent.replace(/\s+/g, "")).toMatch(
      /^Controls−countColourSettingsSaveLoadResetOpenExportframeExportPNG/,
    ),
  )
  const field = () => panel().querySelector<HTMLInputElement>("input[type=number]")!
  expect(field().value).toBe("12")

  api().setParams({ count: 20 })
  await vi.waitFor(() => expect(field().value).toBe("20"))
})

describe("number control", () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { size: param.number(0.5, { min: 0, max: 1 }), count: param.int(3) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>

  const type = (input: HTMLInputElement, value: string, event: "input" | "change") => {
    input.value = value
    input.dispatchEvent(new Event(event))
  }

  it("shows a slider only when min and max are set, and the field sets the value", async () => {
    const { screen, api } = await mount(sketch)
    await vi.waitFor(() => expect(screen.container.querySelectorAll("input[type=number]")).toHaveLength(2))
    expect(screen.container.querySelectorAll("input[type=range]")).toHaveLength(1)

    const [, countField] = screen.container.querySelectorAll<HTMLInputElement>("input[type=number]")
    type(countField!, "7.6", "change")
    await vi.waitFor(() => expect(api().params.count).toBe(8))
  })

  it("turns a slider drag into one undo step", async () => {
    const { screen, api } = await mount(sketch)
    const slider = await vi.waitFor(() => screen.container.querySelector<HTMLInputElement>("input[type=range]")!)

    slider.dispatchEvent(new PointerEvent("pointerdown"))
    for (const value of ["0.6", "0.7", "0.8"]) type(slider, value, "input")
    slider.dispatchEvent(new Event("change"))
    expect(api().params.size).toBe(0.8)

    api().history.undo()
    expect(api().params.size).toBe(0.5)
  })
})

it("shows only export and keys for a sketch without params", async () => {
  const { screen } = await mount(() => () => {})
  const panel = await vi.waitFor(() => screen.container.querySelector(".canvascraft-panel")!)
  expect(panel.textContent.replace(/\s+/g, "")).toMatch(/^Controls−SettingsExportframeExportPNG.*Keys/)
})

it("a checkbox toggles a boolean param", async () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { grid: param.boolean(true) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  const { screen, api } = await mount(sketch)
  const box = await vi.waitFor(() => screen.container.querySelector<HTMLInputElement>("input[type=checkbox]")!)
  expect(box.checked).toBe(true)

  box.click()
  expect(api().params.grid).toBe(false)
  await vi.waitFor(() => expect(box.checked).toBe(false))

  box.click()
  api().setParams({ grid: false })
  await nextTick()
  expect(box.checked).toBe(false)
})

describe("colour control", () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { tint: param.color("tomato") },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>

  const setup = async () => {
    const { screen, api } = await mount(sketch)
    const picker = await vi.waitFor(() => screen.container.querySelector<HTMLInputElement>("input[type=color]")!)
    const text = screen.container.querySelector<HTMLInputElement>("input[type=text]")!
    return { api, picker, text }
  }

  it("shows the value as hex in the picker and as written in the text field", async () => {
    const { picker, text } = await setup()
    expect(picker.value).toBe("#ff6347")
    expect(text.value).toBe("tomato")
  })

  it("turns picking into one undo step", async () => {
    const { api, picker } = await setup()
    for (const value of ["#000000", "#111111", "#222222"]) {
      picker.value = value
      picker.dispatchEvent(new Event("input"))
    }
    picker.dispatchEvent(new Event("change"))
    expect(api().params.tint).toBe("#222222")

    api().history.undo()
    expect(api().params.tint).toBe("tomato")
  })

  it("takes any CSS colour as text and puts back a bad one", async () => {
    const { api, text } = await setup()
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})

    text.value = "oklch(0.7 0.1 200)"
    text.dispatchEvent(new Event("change"))
    expect(api().params.tint).toBe("oklch(0.7 0.1 200)")

    await vi.waitFor(() => expect(text.value).toBe("oklch(0.7 0.1 200)"))
    text.value = "not a colour"
    text.dispatchEvent(new Event("change"))
    expect(api().params.tint).toBe("oklch(0.7 0.1 200)")
    expect(text.value).toBe("oklch(0.7 0.1 200)")
    warn.mockRestore()
  })
})

it("a select picks one of the options, numbers included", async () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { shape: param.select("dot", ["dot", "line"]), sides: param.select(3, [3, 4, 6]) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  const { screen, api } = await mount(sketch)
  await vi.waitFor(() => expect(screen.container.querySelectorAll("select:not([aria-label])")).toHaveLength(2))
  const [shape, sides] = screen.container.querySelectorAll<HTMLSelectElement>("select:not([aria-label])")

  expect(shape!.value).toBe("dot")
  shape!.selectedIndex = 1
  shape!.dispatchEvent(new Event("change"))
  expect(api().params.shape).toBe("line")

  sides!.selectedIndex = 2
  sides!.dispatchEvent(new Event("change"))
  expect(api().params.sides).toBe(6)
  await vi.waitFor(() => expect(sides!.value).toBe("6"))
})

it("a seed can be typed or randomised", async () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { seed: param.seed(1) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  const { screen, api } = await mount(sketch)
  const field = await vi.waitFor(() => screen.container.querySelector<HTMLInputElement>("input[type=number]")!)

  field.value = "42"
  field.dispatchEvent(new Event("change"))
  expect(api().params.seed).toBe(42)

  vi.spyOn(Math, "random").mockReturnValue(0.5)
  ;[...screen.container.querySelectorAll("button")].find((b) => b.textContent.trim() === "Random")!.click()
  expect(api().params.seed).toBe(500000)
  vi.restoreAllMocks()
})

it("a text field sets text on change, multiline as a textarea", async () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { title: param.text("hi"), notes: param.text("a", { multiline: true }) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  const { screen, api } = await mount(sketch)
  const field = await vi.waitFor(() => screen.container.querySelector<HTMLInputElement>("input[type=text]")!)
  expect(screen.container.querySelector("textarea")!.value).toBe("a")

  field.value = "hello"
  field.dispatchEvent(new Event("change"))
  expect(api().params.title).toBe("hello")
})

describe("vec2 control", () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { at: param.vec2([0.5, 0.5], { min: 0, max: 1 }) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>

  it("sets one coordinate from its field", async () => {
    const { screen, api } = await mount(sketch)
    await vi.waitFor(() => expect(screen.container.querySelectorAll("input[type=number]")).toHaveLength(2))
    const [, y] = screen.container.querySelectorAll<HTMLInputElement>("input[type=number]")
    y!.value = "0.2"
    y!.dispatchEvent(new Event("change"))
    expect(api().params.at).toEqual([0.5, 0.2])
  })

  it("turns a drag on the pad into one undo step", async () => {
    const { screen, api } = await mount(sketch)
    const pad = await vi.waitFor(() => screen.container.querySelector<HTMLElement>("[style*='crosshair']")!)
    const box = pad.getBoundingClientRect()
    const point = (type: string, fx: number, fy: number) =>
      pad.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          bubbles: true,
          clientX: box.left + box.width * fx,
          clientY: box.top + box.height * fy,
        }),
      )

    vi.spyOn(pad, "setPointerCapture").mockImplementation(() => {})
    vi.spyOn(pad, "hasPointerCapture").mockReturnValue(true)
    point("pointerdown", 0, 0)
    point("pointermove", 0.25, 0.75)
    point("pointermove", 1, 1.5)
    point("pointerup", 1, 1)
    expect(api().params.at).toEqual([1, 1])

    api().history.undo()
    expect(api().params.at).toEqual([0.5, 0.5])
    vi.restoreAllMocks()
  })
})

describe("history buttons", () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100] },
    params: { grid: param.boolean(true) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>

  const setup = async () => {
    const { screen, api } = await mount(sketch)
    const box = await vi.waitFor(() => screen.container.querySelector<HTMLInputElement>("input[type=checkbox]")!)
    const button = (label: string) =>
      [...screen.container.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === label || b.getAttribute("aria-label") === label,
      )!
    return { api, box, button }
  }

  it("undo and redo follow a click on a control", async () => {
    const { api, box, button } = await setup()
    expect(button("Undo").disabled).toBe(true)

    box.click()
    await vi.waitFor(() => expect(button("Undo").disabled).toBe(false))
    button("Undo").click()
    await vi.waitFor(() => expect(box.checked).toBe(true))
    expect(api().params.grid).toBe(true)
    expect(button("Redo").disabled).toBe(false)

    button("Redo").click()
    await vi.waitFor(() => expect(box.checked).toBe(false))
  })

  it("save enables load, and load brings the saved values back", async () => {
    const { api, box, button } = await setup()
    expect(button("Load").disabled).toBe(true)

    button("Save").click()
    await vi.waitFor(() => expect(button("Load").disabled).toBe(false))
    box.click()
    expect(api().params.grid).toBe(false)

    button("Load").click()
    await vi.waitFor(() => expect(box.checked).toBe(true))
  })

  it("reset puts the starting values back, and can be undone", async () => {
    const { api, box, button } = await setup()
    box.click()
    expect(api().params.grid).toBe(false)

    button("Reset").click()
    await vi.waitFor(() => expect(box.checked).toBe(true))
    button("Undo").click()
    await vi.waitFor(() => expect(box.checked).toBe(false))
  })

  it("open loads an exported .json file, as one undo step", async () => {
    const { api, box, button } = await setup()
    const input = document.querySelector<HTMLInputElement>("input[type=file]")!
    const files = new DataTransfer()
    files.items.add(new File([JSON.stringify({ time: 0, params: { grid: false } })], "sketch.json"))
    input.files = files.files
    input.dispatchEvent(new Event("change"))

    await vi.waitFor(() => expect(box.checked).toBe(false))
    expect(api().params.grid).toBe(false)
    expect(input.value).toBe("")
    button("Undo").click()
    await vi.waitFor(() => expect(box.checked).toBe(true))
  })
})

it("lists the hotkeys in use, leaving out the ones turned off", async () => {
  const sketch = defineSketch({
    settings: { dimensions: [200, 100], hotkeys: { undo: "u", record: false } },
    params: { on: param.boolean(true) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  const { screen } = await mount(sketch)
  const list = await vi.waitFor(() => screen.container.querySelector("details.canvascraft-hotkeys")!)
  const rows = [...list.querySelectorAll("div")].map((row) => row.textContent)

  expect(rows[0]).toBe("UndoU")
  expect(rows.some((row) => row?.startsWith("Record"))).toBe(false)
  expect(rows.some((row) => row?.startsWith("Export frame"))).toBe(true)
})

describe("export row", () => {
  const mountWith = (settings: Record<string, unknown>) =>
    mount(
      defineSketch({
        settings: { dimensions: [40, 20], ...settings },
        params: { on: param.boolean(true) },
        sketch: () => () => {},
      }) as unknown as SketchInput<ContextType, ParamSchema>,
    )
  const button = (container: HTMLElement, label: RegExp) =>
    [...container.querySelectorAll("button")].find((b) => label.test(b.textContent.trim()))

  it("exports a frame, and shows Record only for loops", async () => {
    const { screen, api } = await mountWith({})
    const exportFrame = vi.spyOn(api(), "exportFrame").mockResolvedValue(new Blob())
    await vi.waitFor(() => expect(button(screen.container, /^Export$/)).toBeDefined())
    expect(button(screen.container, /^Record$/)).toBeUndefined()
    button(screen.container, /^Export$/)!.click()
    expect(exportFrame).toHaveBeenCalled()
  })

  it("exports with the picked format and scale, starting from the sketch's settings", async () => {
    const { screen, api } = await mountWith({ encoding: "image/webp" })
    const exportFrame = vi.spyOn(api(), "exportFrame").mockResolvedValue(new Blob())
    const format = await vi.waitFor(() =>
      screen.container.querySelector<HTMLSelectElement>("[aria-label='Image format']")!,
    )
    await vi.waitFor(() => expect(format.value).toBe("WebP"))

    format.value = "JPEG"
    format.dispatchEvent(new Event("change"))
    const scale = screen.container.querySelector<HTMLSelectElement>("[aria-label='Scale']")!
    scale.value = "2×"
    scale.dispatchEvent(new Event("change"))
    await nextTick()
    button(screen.container, /^Export$/)!.click()
    expect(exportFrame).toHaveBeenCalledWith({ encoding: "image/jpeg", exportPixelRatio: 2 })
  })

  it("records a loop, showing progress and cancelling on a second click", async () => {
    const { screen, api } = await mountWith({ animate: true, playing: false, duration: 1, fps: 10 })
    let signal: AbortSignal | undefined
    const recordSpy = vi.spyOn(api(), "record").mockImplementation((options) => {
      signal = options?.signal
      options?.onProgress?.(0.5)
      return new Promise(() => {})
    })
    const record = await vi.waitFor(() => button(screen.container, /^Record$/)!)
    const format = screen.container.querySelector<HTMLSelectElement>("[aria-label='Record format']")!
    format.value = "GIF"
    format.dispatchEvent(new Event("change"))
    await nextTick()
    record.click()
    expect(recordSpy).toHaveBeenCalledWith(expect.objectContaining({ recordFormat: "gif", exportPixelRatio: 1 }))
    await vi.waitFor(() => expect(record.textContent.trim()).toBe("Cancel · 50%"))
    record.click()
    expect(signal?.aborted).toBe(true)
  })
})

describe("look", () => {
  const sketch = defineSketch({
    settings: { dimensions: [40, 20] },
    params: { on: param.boolean(true) },
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>

  const mountPanel = async (props: Record<string, unknown>) => {
    const App = defineComponent(
      () => () =>
        h("div", { style: "width: 400px; height: 300px" }, [
          h(
            Sketch,
            { sketch },
            {
              default: (controls: SketchControls<ParamSchema>) => h(SketchPanel, { controls, ...props }),
            },
          ),
        ]),
    )
    const screen = await render(App)
    return vi.waitFor(() => screen.container.querySelector<HTMLElement>(".canvascraft-panel")!)
  }

  it("starts collapsed to a small plus button and opens", async () => {
    const panel = await mountPanel({ title: "Grid" })
    const heading = panel.querySelector("button")!
    const checkbox = panel.querySelector<HTMLInputElement>("input[type=checkbox]")!
    expect(heading.textContent.trim()).toBe("+")
    expect(heading.getAttribute("aria-label")).toBe("Open Grid")
    expect(heading.getAttribute("aria-expanded")).toBe("false")
    expect(checkbox.checkVisibility()).toBe(false)

    heading.click()
    await vi.waitFor(() => expect(checkbox.checkVisibility()).toBe(true))
    expect(heading.getAttribute("aria-expanded")).toBe("true")
    expect(heading.textContent.replace(/\s+/g, "")).toBe("Grid−")
  })

  it("follows the theme prop and the --cc-panel custom properties", async () => {
    document.body.style.setProperty("--cc-panel-bg", "rgb(1, 2, 3)")
    const dark = await mountPanel({ theme: "dark" })
    expect(getComputedStyle(dark).colorScheme).toBe("dark")
    expect(getComputedStyle(dark).backgroundColor).toBe("rgb(1, 2, 3)")
    document.body.style.removeProperty("--cc-panel-bg")
    document.body.replaceChildren()

    const light = await mountPanel({ theme: "light" })
    expect(getComputedStyle(light).color).toBe("rgb(24, 24, 27)")
  })

  it("theme and accent can be picked in the panel, and are remembered", async () => {
    localStorage.clear()
    const panel = await mountPanel({ collapsed: false })
    const select = panel.querySelector<HTMLSelectElement>("[aria-label='Theme']")!
    select.value = "Dark"
    select.dispatchEvent(new Event("change"))
    panel.querySelector<HTMLButtonElement>("[aria-label='Accent #e11d48']")!.click()
    await vi.waitFor(() => expect(getComputedStyle(panel).colorScheme).toBe("dark"))
    expect(getComputedStyle(panel).accentColor).toBe("rgb(225, 29, 72)")
    document.body.replaceChildren()

    const again = await mountPanel({})
    expect(getComputedStyle(again).colorScheme).toBe("dark")
    localStorage.clear()
  })
})

it("plays, pauses and scrubs animated sketches", async () => {
  const sketch = defineSketch({
    settings: { dimensions: [40, 20], animate: true, playing: false, duration: 1, fps: 10 },
    params: {},
    sketch: () => () => {},
  }) as unknown as SketchInput<ContextType, ParamSchema>
  const { screen, api } = await mount(sketch)
  const play = await vi.waitFor(() =>
    [...screen.container.querySelectorAll("button")].find((b) => b.textContent.trim() === "Play")!,
  )
  play.click()
  await vi.waitFor(() => expect(api().state.playing).toBe(true))
  expect(play.textContent.trim()).toBe("Pause")

  const time = screen.container.querySelector<HTMLInputElement>("[aria-label='Time']")!
  time.value = "0.5"
  time.dispatchEvent(new Event("input"))
  await vi.waitFor(() => expect(api().state.frame).toBe(5))
  expect(api().state.playing).toBe(false)
  await vi.waitFor(() => expect(screen.container.textContent).toContain("6 / 10"))
})
