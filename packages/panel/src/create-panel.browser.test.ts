import { afterEach, describe, expect, it, vi } from "vitest"

import { createSketch, defineSketch, param } from "@canvascraft/core"

import { createPanel } from "./create-panel"

import type { Panel } from "./create-panel"
import type { ContextType, ParamSchema, RecordOptions, SketchManager } from "@canvascraft/core"

const mount = () => {
  const parent = document.createElement("div")
  parent.style.cssText = "width: 600px; height: 400px"
  const canvas = document.createElement("canvas")
  parent.append(canvas)
  document.body.append(parent)
  return canvas
}

afterEach(() => {
  document.body.replaceChildren()
  sessionStorage.clear()
  localStorage.clear()
})

it("floats in the top-right corner of the canvas's parent", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {})
  const panel = createPanel(manager)
  const parent = canvas.parentElement!

  expect(panel.element.parentElement).toBe(parent)
  expect(parent.style.position).toBe("relative")
  const box = panel.element.getBoundingClientRect()
  const outer = parent.getBoundingClientRect()
  expect(outer.right - box.right).toBe(12)
  expect(box.top - outer.top).toBe(12)
  manager.destroy()
})

it("starts collapsed to a + button and opens on click", async () => {
  const manager = await createSketch(mount(), () => () => {})
  const panel = createPanel(manager, { title: "Grid" })
  const sign = panel.element.querySelector<HTMLButtonElement>("[aria-label='Open Grid']")!

  expect(panel.collapsed).toBe(true)
  expect(sign.textContent).toBe("+")
  expect(sign.getAttribute("aria-expanded")).toBe("false")
  expect(panel.element.getBoundingClientRect().width).toBeLessThan(60)
  const outer = panel.element.getBoundingClientRect()
  const inner = sign.getBoundingClientRect()
  expect(outer.width - inner.width).toBe(2)
  expect(outer.height - inner.height).toBe(2)

  sign.click()
  expect(panel.collapsed).toBe(false)
  expect(sign.textContent).toBe("−")
  expect(sign.getAttribute("aria-label")).toBe("Collapse Grid")
  const open = sign.getBoundingClientRect()
  expect(open.width).toBeGreaterThanOrEqual(24)
  expect(open.height).toBeGreaterThanOrEqual(30)
  expect(panel.element.getBoundingClientRect().width).toBe(320)

  panel.element.querySelector("span")!.click()
  expect(panel.collapsed).toBe(false)
  sign.click()
  expect(panel.collapsed).toBe(true)
  manager.destroy()
})

it("collapse and expand switch it from code", async () => {
  const manager = await createSketch(mount(), () => () => {})
  const panel = createPanel(manager, { collapsed: false })

  expect(panel.collapsed).toBe(false)
  panel.collapse()
  expect(panel.element.querySelector("[aria-label='Open Controls']")!.getAttribute("aria-expanded")).toBe("false")
  expect(panel.element.querySelector<HTMLElement>("button[aria-label=Hotkeys]")!.parentElement!.style.display).toBe(
    "none",
  )
  panel.expand()
  expect(panel.collapsed).toBe(false)
  manager.destroy()
})

it("theme picks the colour scheme, and auto leaves it to the page", async () => {
  const manager = await createSketch(mount(), () => () => {})

  expect(createPanel(manager, { theme: "dark" }).element.style.colorScheme).toBe("dark")
  expect(createPanel(manager).element.style.colorScheme).toBe("")
  manager.destroy()
})

it("destroy removes the panel and restores the parent", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {})
  const panel = createPanel(manager)

  panel.destroy()
  panel.destroy()
  expect(panel.element.isConnected).toBe(false)
  expect(canvas.parentElement!.style.position).toBe("")
  manager.destroy()
})

it("leaves an already positioned parent alone, and can go somewhere else", async () => {
  const canvas = mount()
  canvas.parentElement!.style.position = "absolute"
  const elsewhere = document.body.appendChild(document.createElement("div"))
  const manager = await createSketch(canvas, () => () => {})

  createPanel(manager)
  expect(canvas.parentElement!.style.position).toBe("absolute")
  const panel = createPanel(manager, { parent: elsewhere })
  expect(panel.element.parentElement).toBe(elsewhere)
  manager.destroy()
})

describe("number rows", () => {
  const definition = defineSketch({
    settings: { name: "rows" },
    params: { size: param.number(0.5, { min: 0, max: 1, label: "Size" }), count: param.int(3) },
    sketch: () => () => {},
  })

  const setup = async () => {
    const manager = await createSketch(mount(), definition)
    const panel = createPanel(manager, { collapsed: false })
    const [size, count] = panel.element.querySelectorAll<HTMLElement>(".canvascraft-params > div")
    return { manager, panel, size: size!, count: count! }
  }

  const type = (input: HTMLInputElement, value: string, event: "input" | "change" = "change") => {
    input.value = value
    input.dispatchEvent(new Event(event))
  }

  it("shows a row per param, with a slider only when min and max are set", async () => {
    const { manager, size, count } = await setup()

    expect(size.firstElementChild!.textContent).toBe("Size")
    expect(count.firstElementChild!.textContent).toBe("count")
    expect([...size.querySelectorAll("input")].map((input) => [input.type, input.value])).toEqual([
      ["range", "0.5"],
      ["number", "0.5"],
    ])
    expect([...count.querySelectorAll("input")].map((input) => [input.type, input.step])).toEqual([["number", "1"]])
    manager.destroy()
  })

  it("sets the param, and shows what the store keeps", async () => {
    const { manager, size, count } = await setup()
    const [slider, field] = size.querySelectorAll("input")

    type(slider!, "0.8", "input")
    expect(manager.params.values.size).toBe(0.8)
    expect(field!.value).toBe("0.8")

    type(field!, "5")
    expect(manager.params.values.size).toBe(1)
    expect(field!.value).toBe("1")

    const countField = count.querySelector("input")!
    type(countField, "")
    expect(manager.params.values.count).toBe(3)
    expect(countField.value).toBe("3")
    manager.destroy()
  })

  it("follows changes from code and undo", async () => {
    const { manager, size } = await setup()
    const field = size.querySelectorAll("input")[1]!

    manager.params.set({ size: 0.2 })
    expect(field.value).toBe("0.2")
    manager.history.undo()
    expect(field.value).toBe("0.5")
    manager.destroy()
  })

  it("a slider drag undoes as one step", async () => {
    const { manager, size } = await setup()
    const slider = size.querySelector("input")!

    slider.dispatchEvent(new PointerEvent("pointerdown"))
    type(slider, "0.6", "input")
    type(slider, "0.7", "input")
    slider.dispatchEvent(new PointerEvent("pointerup"))
    manager.history.undo()
    expect(manager.params.values.size).toBe(0.5)
    manager.destroy()
  })

  it("stops following the store after destroy", async () => {
    const { manager, panel, size } = await setup()
    const field = size.querySelectorAll("input")[1]!

    panel.destroy()
    manager.params.set({ size: 0.1 })
    expect(field.value).toBe("0.5")
    manager.destroy()
  })
})

describe("boolean and select rows", () => {
  const definition = defineSketch({
    settings: { name: "toggles" },
    params: { outline: param.boolean(false), shape: param.select("circle", ["circle", "square", 3]) },
    sketch: () => () => {},
  })

  const setup = async () => {
    const manager = await createSketch(mount(), definition)
    const panel = createPanel(manager, { collapsed: false })
    return {
      manager,
      box: panel.element.querySelector<HTMLInputElement>("input[role=switch]")!,
      select: panel.element.querySelector("select")!,
    }
  }

  it("a switch toggles the boolean and follows the store", async () => {
    const { manager, box } = await setup()

    box.click()
    expect(manager.params.values.outline).toBe(true)
    expect(box.checked).toBe(true)
    manager.history.undo()
    expect(box.checked).toBe(false)
    manager.destroy()
  })

  it("a dropdown picks an option by position and follows the store", async () => {
    const { manager, select } = await setup()

    expect([...select.options].map((option) => option.text)).toEqual(["circle", "square", "3"])
    expect(select.selectedIndex).toBe(0)
    select.selectedIndex = 2
    select.dispatchEvent(new Event("change"))
    expect(manager.params.values.shape).toBe(3)

    manager.params.set({ shape: "square" })
    expect(select.selectedIndex).toBe(1)
    manager.destroy()
  })
})

describe("colour and seed rows", () => {
  const definition = defineSketch({
    settings: { name: "colours" },
    params: { ink: param.color("tomato"), seed: param.seed(42) },
    sketch: () => () => {},
  })

  const setup = async () => {
    const manager = await createSketch(mount(), definition)
    const panel = createPanel(manager, { collapsed: false })
    return {
      manager,
      inputs: panel.element.querySelectorAll("input"),
      random: panel.element.querySelectorAll("button")[1]!,
    }
  }

  it("the picker sets the colour and undoes as one step, the field takes any CSS colour", async () => {
    const { manager, inputs } = await setup()
    const [picker, text] = inputs

    expect([picker!.value, text!.value]).toEqual(["#ff6347", "tomato"])
    for (const value of ["#000000", "#ff0000"]) {
      picker!.value = value
      picker!.dispatchEvent(new Event("input"))
    }
    picker!.dispatchEvent(new Event("change"))
    expect(manager.params.values.ink).toBe("#ff0000")
    expect(text!.value).toBe("#ff0000")
    manager.history.undo()
    expect(manager.params.values.ink).toBe("tomato")

    text!.value = " rebeccapurple "
    text!.dispatchEvent(new Event("change"))
    expect(manager.params.values.ink).toBe("rebeccapurple")
    expect(picker!.value).toBe("#663399")
    manager.destroy()
  })

  it("the seed field and Random set the seed, an empty field puts it back", async () => {
    const { manager, inputs, random } = await setup()
    const seed = inputs[2]!

    seed.value = "7"
    seed.dispatchEvent(new Event("change"))
    expect(manager.params.values.seed).toBe(7)
    seed.value = ""
    seed.dispatchEvent(new Event("change"))
    expect(seed.value).toBe("7")

    random.click()
    expect(seed.value).toBe(String(manager.params.values.seed))
    manager.destroy()
  })
})

describe("text and vec2 rows", () => {
  const definition = defineSketch({
    settings: { name: "texts" },
    params: {
      title: param.text("Hello"),
      note: param.text("a\nb", { multiline: true }),
      origin: param.vec2([0.5, 0.5], { min: 0, max: 1 }),
      offset: param.vec2([3, 4]),
    },
    sketch: () => () => {},
  })

  const setup = async () => {
    const manager = await createSketch(mount(), definition)
    const panel = createPanel(manager, { collapsed: false })
    const rows = panel.element.querySelectorAll<HTMLElement>(".canvascraft-params > div")
    return { manager, rows: [...rows] }
  }

  it("text sets on change, and multiline gets a text area", async () => {
    const { manager, rows } = await setup()
    const title = rows[0]!.querySelector("input")!

    expect(rows[1]!.querySelector("textarea")!.value).toBe("a\nb")
    title.value = "Bye"
    title.dispatchEvent(new Event("change"))
    expect(manager.params.values.title).toBe("Bye")
    manager.destroy()
  })

  it("the pad only shows with min and max, and the fields set one coordinate", async () => {
    const { manager, rows } = await setup()
    const [origin, offset] = [rows[2]!, rows[3]!]

    expect(origin.querySelector("span[style*=crosshair]")).not.toBeNull()
    expect(offset.querySelector("span[style*=crosshair]")).toBeNull()
    const [x, y] = offset.querySelectorAll("input")
    expect([x!.value, y!.value]).toEqual(["3", "4"])
    y!.value = "9"
    y!.dispatchEvent(new Event("change"))
    expect(manager.params.values.offset).toEqual([3, 9])
    y!.value = ""
    y!.dispatchEvent(new Event("change"))
    expect(y!.value).toBe("9")
    manager.destroy()
  })

  it("dragging on the pad moves the point, y down, as one undo step", async () => {
    const { manager, rows } = await setup()
    const pad = rows[2]!.querySelector<HTMLElement>("span[style*=crosshair]")!
    pad.setPointerCapture = () => {}
    pad.hasPointerCapture = () => true
    const box = pad.getBoundingClientRect()
    const at = (type: string, x: number, y: number) =>
      pad.dispatchEvent(
        new PointerEvent(type, { pointerId: 1, clientX: box.left + x * box.width, clientY: box.top + y * box.height }),
      )

    at("pointerdown", 0.25, 0.25)
    at("pointermove", 1, 0)
    at("pointerup", 1, 0)
    expect(manager.params.values.origin).toEqual([1, 0])
    manager.history.undo()
    expect(manager.params.values.origin).toEqual([0.5, 0.5])
    manager.destroy()
  })
})

describe("playback row", () => {
  const loop = { animate: true, playing: false, duration: 2, fps: 10 }
  const row = (panel: Panel) => panel.element.querySelector<HTMLElement>(".canvascraft-playback")!

  it("is hidden for still sketches", async () => {
    const manager = await createSketch(mount(), () => () => {})
    const panel = createPanel(manager, { collapsed: false })

    expect(row(panel).style.display).toBe("none")
    manager.destroy()
  })

  it("plays and pauses, and counts frames from 1", async () => {
    const manager = await createSketch(mount(), () => () => {}, loop)
    const panel = createPanel(manager, { collapsed: false })
    const [play] = row(panel).querySelectorAll("button")

    expect(row(panel).textContent).toBe("1 / 20")
    expect(play!.getAttribute("aria-label")).toBe("Play")
    play!.click()
    expect(manager.props.playing).toBe(true)
    expect(play!.getAttribute("aria-label")).toBe("Pause")
    await vi.waitFor(() => expect(row(panel).textContent).toMatch(/^\d+ \/ 20$/))
    play!.click()
    expect(manager.props.playing).toBe(false)
    manager.destroy()
  })

  it("the time slider seeks, and plays on from there when it was playing", async () => {
    const manager = await createSketch(mount(), () => () => {}, { ...loop, playing: true })
    const panel = createPanel(manager, { collapsed: false })
    const time = row(panel).querySelector("input")!

    expect([time.max, time.step]).toEqual(["1.9", "0.1"])
    time.value = "1"
    time.dispatchEvent(new Event("input"))
    expect(manager.props.playing).toBe(false)
    expect(manager.props.frame).toBe(10)

    time.dispatchEvent(new Event("change"))
    expect(manager.props.playing).toBe(true)
    expect(manager.props.time).toBeGreaterThanOrEqual(1)
    manager.destroy()
  })

  it("the repeat toggle turns loop off and on", async () => {
    const manager = await createSketch(mount(), () => () => {}, loop)
    const panel = createPanel(manager, { collapsed: false })
    const repeat = row(panel).querySelector<HTMLButtonElement>("[aria-label=Repeat]")!

    expect(repeat.getAttribute("aria-pressed")).toBe("true")
    repeat.click()
    expect(manager.props.settings.loop).toBe(false)
    expect(repeat.getAttribute("aria-pressed")).toBe("false")
    repeat.click()
    expect(manager.props.settings.loop).toBe(true)
    manager.destroy()
  })

  it("has no repeat toggle without a duration", async () => {
    const manager = await createSketch(mount(), () => () => {}, { animate: true })
    const panel = createPanel(manager, { collapsed: false })
    expect(row(panel).querySelector<HTMLElement>("[aria-label=Repeat]")!.style.display).toBe("none")
    manager.destroy()
  })

  it("the time slider keeps a paused sketch paused", async () => {
    const manager = await createSketch(mount(), () => () => {}, loop)
    const panel = createPanel(manager, { collapsed: false })
    const time = row(panel).querySelector("input")!

    time.value = "1"
    time.dispatchEvent(new Event("input"))
    time.dispatchEvent(new Event("change"))
    expect(manager.props.playing).toBe(false)
    await vi.waitFor(() => expect(row(panel).textContent).toBe("11 / 20"))
    manager.destroy()
  })
})

describe("settings", () => {
  const definition = defineSketch({
    settings: { name: "settings" },
    params: { count: param.int(3) },
    sketch: () => () => {},
  })

  const setup = async () => {
    const manager = await createSketch(mount(), definition)
    const panel = createPanel(manager, { collapsed: false })
    const settings = panel.element.querySelector<HTMLDetailsElement>(".canvascraft-settings")!
    const tool = (label: string) =>
      [...settings.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") ?? b.textContent) === label)!
    return { manager, settings, tool, file: settings.querySelector<HTMLInputElement>("input[type=file]")! }
  }

  it("starts folded, and has no history tools for a sketch without params", async () => {
    const manager = await createSketch(mount(), () => () => {})
    const settings = createPanel(manager, { collapsed: false }).element.querySelector("details")!

    expect(settings.open).toBe(false)
    expect(settings.querySelector("[aria-label=Undo]")).toBeNull()
    manager.destroy()
  })

  it("undo and redo follow the history", async () => {
    const { manager, tool } = await setup()

    expect([tool("Undo").disabled, tool("Redo").disabled]).toEqual([true, true])
    manager.params.set({ count: 5 })
    expect(tool("Undo").disabled).toBe(false)
    tool("Undo").click()
    expect(manager.params.values.count).toBe(3)
    expect(tool("Redo").disabled).toBe(false)
    tool("Redo").click()
    expect(manager.params.values.count).toBe(5)
    manager.destroy()
  })

  it("save, load and reset", async () => {
    const { manager, tool } = await setup()

    expect(tool("Load").disabled).toBe(true)
    manager.params.set({ count: 5 })
    tool("Save").click()
    expect(tool("Load").disabled).toBe(false)
    tool("Reset").click()
    expect(manager.params.values.count).toBe(3)
    tool("Load").click()
    expect(manager.params.values.count).toBe(5)
    manager.destroy()
  })

  it("open loads a params file", async () => {
    const { manager, tool, file } = await setup()
    const picked = new Promise<void>((resolve) =>
      file.addEventListener("click", (e) => (e.preventDefault(), resolve())),
    )

    tool("Open").click()
    await picked
    const transfer = new DataTransfer()
    transfer.items.add(new File([JSON.stringify({ time: 0, params: { count: 9 } })], "sketch.json"))
    file.files = transfer.files
    file.dispatchEvent(new Event("change"))
    await vi.waitFor(() => expect(manager.params.values.count).toBe(9))
    expect(file.value).toBe("")
    manager.destroy()
  })
})

describe("export groups", () => {
  const loop = { animate: true, playing: false, duration: 1, fps: 10 }
  const groups = (panel: Panel) => [...panel.element.querySelectorAll<HTMLElement>(".canvascraft-export > div")]

  it("exports a frame with the picked format and scale", async () => {
    const manager = await createSketch(mount(), () => () => {}, { exportPixelRatio: 3 })
    const exportFrame = vi.spyOn(manager, "exportFrame").mockResolvedValue(new Blob())
    const [frame] = groups(createPanel(manager, { collapsed: false }))
    const [format, scale] = frame!.querySelectorAll("select")

    expect([...scale!.options].map((option) => option.text)).toEqual(["1×", "2×", "3×", "4×"])
    expect([format!.selectedIndex, scale!.selectedIndex]).toEqual([0, 2])
    format!.selectedIndex = 3
    format!.dispatchEvent(new Event("change"))
    scale!.selectedIndex = 1
    scale!.dispatchEvent(new Event("change"))
    frame!.querySelector("button")!.click()
    expect(exportFrame).toHaveBeenCalledWith({ encoding: "image/svg+xml", exportPixelRatio: 2 })
    manager.destroy()
  })

  it("shows Export animation only for looping sketches", async () => {
    const still = await createSketch(mount(), () => () => {})
    const looping = await createSketch(mount(), () => () => {}, loop)

    expect(groups(createPanel(still))[1]!.style.display).toBe("none")
    expect(groups(createPanel(looping))[1]!.style.display).toBe("")
    still.destroy()
    looping.destroy()
  })

  it("records with the picked format, shows progress and cancels", async () => {
    const manager = await createSketch(mount(), () => () => {}, loop)
    let options: RecordOptions = {}
    vi.spyOn(manager, "record").mockImplementation((given = {}) => {
      options = given
      return new Promise((_, reject) =>
        given.signal!.addEventListener("abort", () => reject(new DOMException("Cancelled", "AbortError"))),
      )
    })
    const onError = vi.fn()
    const panel = createPanel(manager, { onError, collapsed: false })
    panel.element.querySelector("details")!.open = true
    const animation = groups(panel)[1]!
    const record = animation.querySelector("button")!
    const [format, scale] = animation.querySelectorAll("select")

    expect([...format!.options].map((option) => option.text)).toEqual([
      "MP4",
      "GIF",
      "ZIP of PNGs",
      "ZIP of JPEGs",
      "ZIP of WebPs",
      "ZIP of SVGs",
    ])
    expect(format!.value).toBe("MP4")
    format!.selectedIndex = 1
    format!.dispatchEvent(new Event("change"))
    scale!.selectedIndex = 1
    scale!.dispatchEvent(new Event("change"))
    record.click()
    expect(options).toMatchObject({ recordFormat: "gif", encoding: undefined, exportPixelRatio: 2 })
    options.onProgress!(0.5)
    expect(record.textContent).toBe("Cancel · 50%")
    expect(format!.checkVisibility()).toBe(false)
    record.click()
    await vi.waitFor(() => expect(record.textContent).toBe("Record"))
    expect(format!.checkVisibility()).toBe(true)
    expect(onError).not.toHaveBeenCalled()
    manager.destroy()
  })

  it("starts the record pickers from the settings, and keeps them apart from the frame pickers", async () => {
    const manager = await createSketch(mount(), () => () => {}, {
      ...loop,
      encoding: "image/webp",
      exportPixelRatio: 2,
      recordFormat: "zip",
    })
    const record = vi.spyOn(manager, "record").mockResolvedValue(new Blob())
    const [frame, animation] = groups(createPanel(manager))
    const [frameFormat] = frame!.querySelectorAll("select")
    const [format, scale] = animation!.querySelectorAll("select")

    expect([format!.selectedIndex, scale!.selectedIndex]).toEqual([4, 1])
    frameFormat!.selectedIndex = 3
    frameFormat!.dispatchEvent(new Event("change"))
    animation!.querySelector("button")!.click()
    expect(record.mock.lastCall![0]).toMatchObject({
      encoding: undefined,
      exportPixelRatio: 2,
      recordFormat: undefined,
    })
    await vi.waitFor(() => expect(animation!.querySelector("button")!.textContent).toBe("Record"))
    manager.update({ recordFormat: "gif" })
    await vi.waitFor(() => expect(format!.value).toBe("GIF"))
    expect(frameFormat!.selectedIndex).toBe(3)
    manager.destroy()
  })

  it("the frame pickers stay put while a recording uses other settings", async () => {
    const manager = await createSketch(mount(), () => () => {}, loop)
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
    const [frame, animation] = groups(createPanel(manager))
    const [frameFormat, frameScale] = frame!.querySelectorAll("select")
    const [format, scale] = animation!.querySelectorAll("select")
    format!.value = "ZIP of JPEGs"
    format!.dispatchEvent(new Event("change"))
    scale!.selectedIndex = 2
    scale!.dispatchEvent(new Event("change"))
    const seen = new Set<string>()
    manager.subscribe((props) => {
      if (props.recording) seen.add(`${frameFormat!.value} ${frameScale!.value}`)
    })

    const button = animation!.querySelector("button")!
    button.click()
    await vi.waitFor(() => expect(button.textContent).toBe("Record"), { timeout: 5000 })
    expect([...seen]).toEqual(["PNG 1×"])
    vi.restoreAllMocks()
    manager.destroy()
  })

  it("says when a recording comes out different, also with the panel collapsed", async () => {
    vi.stubGlobal("VideoEncoder", undefined)
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
    const manager = await createSketch(mount(), () => () => {}, loop)
    const panel = createPanel(manager)
    const notice = panel.element.querySelector<HTMLElement>(".canvascraft-notice")!
    expect(notice.checkVisibility()).toBe(false)

    await manager.record({ download: false })
    expect(notice.checkVisibility()).toBe(true)
    expect(notice.textContent).toContain("so this is a zip of frames")
    notice.querySelector("button")!.click()
    expect(notice.checkVisibility()).toBe(false)

    const format = groups(panel)[1]!.querySelector("select")!
    format.value = "MP4"
    format.dispatchEvent(new Event("change"))
    groups(panel)[1]!.querySelector("button")!.click()
    await vi.waitFor(() => expect(notice.textContent).toMatch(/^This browser can't record an MP4/))
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    manager.destroy()
  })

  it("sends export errors to onError", async () => {
    const manager = await createSketch(mount(), () => () => {})
    const failure = new Error("nope")
    vi.spyOn(manager, "exportFrame").mockRejectedValue(failure)
    const onError = vi.fn()
    groups(createPanel(manager, { onError }))[0]!.querySelector("button")!.click()

    await vi.waitFor(() => expect(onError).toHaveBeenCalledWith(failure))
    manager.destroy()
  })
})

describe("theme row", () => {
  const setup = async (options = {}) => {
    const manager = await createSketch(mount(), () => () => {})
    const panel = createPanel(manager, { collapsed: false, ...options })
    return {
      manager,
      panel: panel.element,
      theme: panel.element.querySelector<HTMLSelectElement>("[aria-label=Theme]")!,
      accent: (label: string) => panel.element.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!,
    }
  }

  it("picks a theme and an accent, and remembers them for the next panel", async () => {
    const { manager, panel, theme, accent } = await setup()

    expect(theme.selectedIndex).toBe(0)
    theme.selectedIndex = 2
    theme.dispatchEvent(new Event("change"))
    accent("Accent #8b5cf6").click()
    expect(panel.style.colorScheme).toBe("dark")
    expect(panel.style.getPropertyValue("--cc-panel-accent-pick")).toBe("#8b5cf6")

    const next = await setup({ theme: "light" })
    expect(next.panel.style.colorScheme).toBe("dark")
    next.accent("Default accent").click()
    expect(next.panel.style.getPropertyValue("--cc-panel-accent-pick")).toBe("")
    manager.destroy()
    next.manager.destroy()
  })

  it("uses the theme option until something is picked", async () => {
    const { manager, theme } = await setup({ theme: "light" })

    expect(theme.selectedIndex).toBe(1)
    manager.destroy()
  })
})

describe("hotkeys", () => {
  const definition = defineSketch({
    settings: { name: "keys", animate: true, hotkeys: { togglePlay: "p", record: false } },
    params: { count: param.int(3) },
    sketch: () => () => {},
  })

  const open = <T extends ContextType, P extends ParamSchema>(manager: SketchManager<T, P>) => {
    const panel = createPanel(manager, { collapsed: false })
    const button = panel.element.querySelector<HTMLButtonElement>("button[aria-label=Hotkeys]")!
    const list = panel.element.querySelector<HTMLElement>(".canvascraft-hotkeys")!
    return { manager, panel, button, list }
  }
  const setup = async () => open(await createSketch(mount(), definition))

  it("the keyboard button opens a list of the keys in use", async () => {
    const { manager, button, list } = await setup()

    expect(list.style.display).toBe("none")
    button.click()
    expect(list.style.display).toBe("flex")
    expect(button.getAttribute("aria-expanded")).toBe("true")
    const labels = [...list.querySelectorAll("span")].map((span) => span.textContent)
    expect(labels).toContain("Undo")
    expect(labels).not.toContain("Record")
    const play = [...list.children].find((row) => row.textContent.startsWith("Play"))!
    expect(play.querySelector("kbd")!.textContent).toBe("P")
    manager.destroy()
  })

  it("closes on a second click, Escape or a click elsewhere", async () => {
    const { manager, button, list } = await setup()

    button.click()
    button.click()
    expect(list.style.display).toBe("none")
    button.click()
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
    expect(list.style.display).toBe("none")
    button.click()
    list.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
    expect(list.style.display).toBe("flex")
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))
    expect(list.style.display).toBe("none")
    manager.destroy()
  })

  it("leaves out param keys without params, and hides when every key is off", async () => {
    const plain = open(await createSketch(mount(), () => () => {}))
    plain.button.click()
    expect(plain.list.textContent).not.toContain("Undo")
    expect(plain.list.textContent).toContain("Export frame")

    const off = await createSketch(mount(), () => () => {}, { hotkeys: false })
    const panel = createPanel(off, { collapsed: false })
    expect(panel.element.querySelector<HTMLElement>("button[aria-label=Hotkeys]")!.style.display).toBe("none")
    plain.manager.destroy()
    off.destroy()
  })
})
