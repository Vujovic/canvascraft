import { afterEach, describe, expect, it, vi } from "vitest"
import { unzipSync } from "fflate"

import { param } from "../params/params"
import { createSketch } from "./create-sketch"
import { defineSketch } from "./define"
import { SvgExportError } from "./svg"

import type { SketchProps } from "./types"

const mount = (width = 400, height = 300) => {
  const parent = document.createElement("div")
  parent.style.cssText = `width: ${width}px; height: ${height}px`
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

it("sizes the canvas from dimensions and renders on load", async () => {
  const canvas = mount()
  let renders = 0
  const manager = await createSketch(canvas, () => () => void renders++, { dimensions: [200, 100], pixelRatio: 1 })

  expect([canvas.width, canvas.height]).toEqual([200, 100])
  expect(renders).toBeGreaterThanOrEqual(1)
  manager.destroy()
})

it("changes format and size for one export only", async () => {
  const manager = await createSketch(mount(), () => () => {}, { dimensions: [200, 100] })
  const settings = manager.props.settings

  const blob = await manager.exportFrame({ download: false, encoding: "image/jpeg", exportPixelRatio: 2 })
  expect(blob.type).toBe("image/jpeg")
  const bitmap = await createImageBitmap(blob)
  expect([bitmap.width, bitmap.height]).toEqual([400, 200])

  expect(manager.props.settings).toBe(settings)
  expect((await manager.exportFrame({ download: false })).type).toBe("image/png")
  manager.destroy()
})

it("exports at full size times exportPixelRatio", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {}, { dimensions: [200, 100], exportPixelRatio: 2 })

  const bitmap = await createImageBitmap(await manager.exportFrame({ download: false }))
  expect([bitmap.width, bitmap.height]).toEqual([400, 200])
  manager.destroy()
})

const anim = { dimensions: [100, 100], animate: true, playing: false, fps: 10, duration: 2 } as const

it("seek sets time, frame and playhead", async () => {
  const manager = await createSketch(mount(), () => () => {}, anim)
  manager.seek(1)
  expect([manager.props.time, manager.props.frame, manager.props.playhead]).toEqual([1, 10, 0.5])
  manager.destroy()
})

it("play advances time and pause stops it", async () => {
  const manager = await createSketch(mount(), () => () => {}, { ...anim, fps: undefined })
  manager.play()
  await vi.waitFor(() => expect(manager.props.time).toBeGreaterThan(0))
  manager.pause()
  const stopped = manager.props.time
  await new Promise((r) => setTimeout(r, 50))
  expect(manager.props.time).toBe(stopped)
  manager.destroy()
})

it("stops at the end when loop is false", async () => {
  const manager = await createSketch(mount(), () => () => {}, { ...anim, duration: 0.1, loop: false })
  manager.play()
  await vi.waitFor(() => expect(manager.props.playing).toBe(false))
  expect(manager.props.time).toBe(0.1)
  manager.destroy()
})

it("records one frame per step and restores state", async () => {
  const frames: number[] = []
  const manager = await createSketch(mount(), () => (p) => void (p.recording && frames.push(p.frame)), {
    ...anim,
    duration: 0.5,
  })
  manager.seek(0.3)

  const zip = await manager.record({ download: false, recordFormat: "zip" })
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()))

  expect(Object.keys(entries).sort()).toEqual(["0.png", "1.png", "2.png", "3.png", "4.png"])
  expect(entries["4.png"]?.subarray(0, 4)).toEqual(new Uint8Array([137, 80, 78, 71]))
  expect(frames).toEqual([0, 1, 2, 3, 4])
  expect([manager.props.recording, manager.props.time]).toEqual([false, 0.3])
  manager.destroy()
})

describe("recording a GIF", () => {
  const frameCount = async (gif: Blob) => {
    const decoder = new ImageDecoder({ data: gif.stream(), type: "image/gif" })
    await decoder.tracks.ready
    return decoder.tracks.selectedTrack!.frameCount
  }

  it("renders every frame twice (palette, then encoding) and restores state", async () => {
    const frames: number[] = []
    const manager = await createSketch(mount(), () => (p) => void (p.recording && frames.push(p.frame)), {
      ...anim,
      duration: 0.5,
      recordFormat: "gif",
    })
    manager.seek(0.3)

    const gif = await manager.record({ download: false })

    expect(gif.type).toBe("image/gif")
    expect(await frameCount(gif)).toBe(5)
    expect(frames).toEqual([0, 1, 2, 3, 4, 0, 1, 2, 3, 4])
    expect([manager.props.recording, manager.props.time]).toEqual([false, 0.3])
    manager.destroy()
  })

  it("records a GIF for one call without changing the settings", async () => {
    const manager = await createSketch(mount(), () => () => {}, { ...anim, duration: 0.3 })
    const gif = await manager.record({ download: false, recordFormat: "gif" })
    expect(gif.type).toBe("image/gif")
    expect(manager.props.settings.recordFormat).toBeUndefined()
    expect((await manager.record({ download: false, recordFormat: "zip" })).type).toBe("application/zip")
    manager.destroy()
  })

  it("records at 50 fps when the sketch runs faster", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const manager = await createSketch(mount(), () => () => {}, {
      ...anim,
      fps: 60,
      duration: 0.1,
      recordFormat: "gif",
    })

    expect(await frameCount(await manager.record({ download: false }))).toBe(5)
    expect(info).toHaveBeenCalledOnce()
    manager.destroy()
    info.mockRestore()
  })
})

describe("recording an MP4", () => {
  const open = async (file: Blob) => {
    const video = document.createElement("video")
    video.src = URL.createObjectURL(file)
    await new Promise((resolve, reject) => {
      video.onloadeddata = resolve
      video.onerror = () => reject(new Error(video.error?.message))
    })
    return video
  }

  it("renders every frame once at export size and restores state", async () => {
    const frames: number[] = []
    const progress: number[] = []
    const manager = await createSketch(mount(), () => (p) => void (p.recording && frames.push(p.frame)), {
      ...anim,
      dimensions: [160, 90],
      duration: 0.5,
      recordFormat: "mp4",
      exportPixelRatio: 2,
    })
    manager.seek(0.3)

    const file = await manager.record({ download: false, onProgress: (p) => progress.push(p) })
    const video = await open(file)

    expect(file.type).toBe("video/mp4")
    expect([video.videoWidth, video.videoHeight]).toEqual([320, 180])
    expect(video.duration).toBeCloseTo(0.5)
    expect(frames).toEqual([0, 1, 2, 3, 4])
    expect(progress.at(-1)).toBe(1)
    expect([manager.props.recording, manager.props.time]).toEqual([false, 0.3])
    manager.destroy()
  })

  it("stops when aborted, and can record again", async () => {
    const manager = await createSketch(mount(), () => () => {}, { ...anim, recordFormat: "mp4" })
    const controller = new AbortController()
    const aborted = manager.record({ download: false, signal: controller.signal, onProgress: () => controller.abort() })
    await expect(aborted).rejects.toThrow(expect.objectContaining({ name: "AbortError" }))
    expect(manager.props.recording).toBe(false)
    expect((await manager.record({ download: false })).type).toBe("video/mp4")
    manager.destroy()
  })

  it("is the default, and becomes a zip when the browser can't encode video", async () => {
    const manager = await createSketch(mount(), () => () => {}, { ...anim, duration: 0.3 })
    expect((await manager.record({ download: false })).type).toBe("video/mp4")

    vi.stubGlobal("VideoEncoder", undefined)
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const listener = vi.fn()
    manager.onWarning(listener)
    const zip = await manager.record({ download: false })
    expect(Object.keys(unzipSync(new Uint8Array(await zip.arrayBuffer())))).toEqual(["0.png", "1.png", "2.png"])
    expect(warn).toHaveBeenCalledOnce()
    expect(listener).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("zip of frames"))
    manager.destroy()
    warn.mockRestore()
    vi.unstubAllGlobals()
  })

  it("throws instead when the sketch asks for an MP4", async () => {
    vi.stubGlobal("VideoEncoder", undefined)
    const manager = await createSketch(mount(), () => () => {}, { ...anim, recordFormat: "mp4" })
    await expect(manager.record({ download: false })).rejects.toThrow("can't record an MP4")
    expect(manager.props.recording).toBe(false)
    manager.destroy()
    vi.unstubAllGlobals()
  })
})

describe("exporting SVG", () => {
  const svg = { dimensions: [210, 297], units: "mm", encoding: "image/svg+xml", background: "white" } as const

  it("records the frame in sketch units, with the background", async () => {
    const manager = await createSketch(
      mount(),
      () =>
        ({ context }) =>
          context.fillRect(10, 20, 30, 40),
      svg,
    )
    const file = await manager.exportFrame({ download: false })
    const text = await file.text()

    expect(file.type).toBe("image/svg+xml")
    expect(text).toContain(`width="210mm" height="297mm" viewBox="0 0 210 297"`)
    expect(text).toContain(`<path d="M0 0L210 0L210 297L0 297Z" fill="white"/>`)
    expect(text).toContain(`<path d="M10 20L40 20L40 60L10 60Z" fill="#000000"/>`)
    manager.destroy()
  })

  it("records a context kept from setup, then gives the canvas back", async () => {
    const manager = await createSketch(
      mount(),
      ({ context }) =>
        () =>
          context.fillRect(1, 1, 2, 2),
      svg,
    )
    expect(await (await manager.exportFrame({ download: false })).text()).toContain(`d="M1 1L3 1L3 3L1 3Z"`)
    expect(Object.getOwnPropertyNames(manager.props.context)).toEqual([])
    manager.destroy()
  })

  it("records Path2D shapes made in render, then gives the real Path2D back", async () => {
    const native = Path2D
    const manager = await createSketch(
      mount(),
      () =>
        ({ context }) => {
          const square = new Path2D()
          square.rect(1, 1, 2, 2)
          context.fill(square)
        },
      svg,
    )
    expect(await (await manager.exportFrame({ download: false })).text()).toContain(`d="M1 1L3 1L3 3L1 3Z"`)
    expect(Path2D).toBe(native)
    manager.destroy()
  })

  it("rejects with the unsupported calls, downloads nothing and restores the sketch", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {})
    const image = new OffscreenCanvas(1, 1)
    const manager = await createSketch(
      mount(),
      () =>
        ({ context }) => {
          context.drawImage(image, 0, 0)
          context.fillText("hi", 5, 5)
          context.drawImage(image, 0, 0)
        },
      svg,
    )

    const error = await manager.exportFrame().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(SvgExportError)
    expect((error as SvgExportError).unsupported).toEqual([{ method: "drawImage", count: 2 }])
    expect((error as Error).message).toBe("[canvascraft] SVG export stopped: drawImage (2×) can't be drawn as SVG")
    expect(click).not.toHaveBeenCalled()
    expect(manager.props.exporting).toBe(false)
    manager.destroy()
    click.mockRestore()
  })

  it("records a zip of SVGs, naming the frame that fails", async () => {
    const settings = { ...svg, ...anim, duration: 0.3 }
    const manager = await createSketch(
      mount(),
      () =>
        ({ context }) =>
          context.fillRect(0, 0, 1, 1),
      settings,
    )
    const entries = unzipSync(
      new Uint8Array(await (await manager.record({ download: false, recordFormat: "zip" })).arrayBuffer()),
    )
    expect(Object.keys(entries).sort()).toEqual(["0.svg", "1.svg", "2.svg"])
    manager.destroy()

    const failing = await createSketch(
      mount(),
      () =>
        ({ context, frame }) => {
          if (frame === 2) context.createConicGradient(0, 0, 0)
        },
      settings,
    )
    const error = (await failing
      .record({ download: false, recordFormat: "zip" })
      .catch((e: unknown) => e)) as SvgExportError
    expect([error.frame, error.unsupported]).toEqual([2, [{ method: "createConicGradient", count: 1 }]])
    failing.destroy()
  })

  it("sends a failed hotkey export to onError", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    const manager = await createSketch(
      mount(),
      () =>
        ({ context }) =>
          void context.createConicGradient(0, 0, 0),
      svg,
    )
    const errors: unknown[] = []
    manager.onError((error) => errors.push(error))

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "e", code: "KeyE", ctrlKey: true }))
    await vi.waitFor(() => expect(errors[0]).toBeInstanceOf(SvgExportError))
    expect(logged).toHaveBeenCalledWith(errors[0])
    manager.destroy()
    logged.mockRestore()
  })

  it("refuses SVG for WebGL sketches when they are created", async () => {
    await expect(
      createSketch(mount(), () => () => {}, { context: "webgl2", encoding: "image/svg+xml" }),
    ).rejects.toThrow('SVG export needs a 2D context, this sketch uses "webgl2"')
  })
})

it("requestRender batches calls into one render on the next frame", async () => {
  let renders = 0
  const manager = await createSketch(mount(), () => () => void renders++, { dimensions: [100, 100] })
  await new Promise((r) => setTimeout(r, 50))
  const before = renders

  manager.props.requestRender()
  manager.props.requestRender()
  expect(renders).toBe(before)

  await new Promise(requestAnimationFrame)
  expect(renders).toBe(before + 1)
  manager.destroy()
})

it("update resizes, starts animation and rejects a context change", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {}, { dimensions: [200, 100], pixelRatio: 1 })

  manager.update({ dimensions: [300, 150], pixelRatio: 1 })
  expect([canvas.width, canvas.height]).toEqual([300, 150])

  manager.update({ dimensions: [300, 150], pixelRatio: 1, animate: true })
  expect(manager.props.playing).toBe(true)

  expect(() =>
    manager.update({
      // @ts-expect-error a 2D sketch can't switch context
      context: "webgl2",
    }),
  ).toThrow(/cannot change/)
  manager.destroy()
})

it("update merges by default and replaces on request", async () => {
  const canvas = mount()
  const manager = await createSketch(canvas, () => () => {}, { dimensions: [200, 100], pixelRatio: 1, name: "a" })

  manager.update({ dimensions: [300, 150] })
  expect([canvas.width, canvas.height]).toEqual([300, 150])
  expect(manager.props.settings).toEqual({ dimensions: [300, 150], pixelRatio: 1, name: "a" })

  manager.update({ name: undefined })
  expect(manager.props.settings.name).toBeUndefined()

  manager.update({ dimensions: [100, 50] }, { replace: true })
  expect(manager.props.settings).toEqual({ dimensions: [100, 50] })
  manager.destroy()
})

it("subscribe calls back now and on changes until unsubscribed", async () => {
  const manager = await createSketch(mount(), () => () => {}, anim)
  const seen: boolean[] = []
  const off = manager.subscribe((p) => seen.push(p.playing))

  manager.play()
  manager.pause()
  off()
  manager.play()

  expect(seen).toEqual([false, true, false])
  manager.destroy()
})

it("space toggles playback, and not after destroy", async () => {
  const manager = await createSketch(mount(), () => () => {}, anim)
  const space = () => window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space" }))

  space()
  expect(manager.props.playing).toBe(true)
  manager.destroy()
  space()
  expect(manager.props.playing).toBe(false)
})

it("space on a focused button presses the button instead of toggling playback", async () => {
  const manager = await createSketch(mount(), () => () => {}, anim)
  const button = document.body.appendChild(document.createElement("button"))

  button.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }))
  expect(manager.props.playing).toBe(false)
  manager.destroy()
})

it("hotkeys can be changed or turned off one by one", async () => {
  const manager = await createSketch(mount(), () => () => {}, { ...anim, hotkeys: { togglePlay: "p" } })
  const press = (init: KeyboardEventInit) => window.dispatchEvent(new KeyboardEvent("keydown", init))

  press({ code: "Space" })
  expect(manager.props.playing).toBe(false)
  press({ key: "p", code: "KeyP" })
  expect(manager.props.playing).toBe(true)

  manager.update({ hotkeys: { togglePlay: false } })
  press({ key: "p", code: "KeyP" })
  expect(manager.props.playing).toBe(true)
  manager.destroy()
})

it("destroy unloads the sketch and stops rendering", async () => {
  let renders = 0
  let unloads = 0
  const manager = await createSketch(mount(), () => ({ render: () => void renders++, unload: () => void unloads++ }), {
    ...anim,
    playing: true,
  })

  manager.destroy()
  const before = renders
  await new Promise((r) => setTimeout(r, 50))

  expect(unloads).toBe(1)
  expect(renders).toBe(before)
  expect(manager.props.playing).toBe(false)
})

it("a param change renders on the next frame, a reload param runs setup again", async () => {
  let setups = 0
  const seen: number[] = []
  const definition = defineSketch({
    settings: { dimensions: [100, 100] },
    params: { size: param.number(1), seed: param.seed(1) },
    sketch: () => {
      setups++
      return ({ params }) => void seen.push(params.size)
    },
  })
  const manager = await createSketch(mount(), definition)
  expect(manager.props.params).toBe(manager.params.values)

  manager.params.set({ size: 2 })
  await new Promise(requestAnimationFrame)
  expect(seen.at(-1)).toBe(2)
  expect(setups).toBe(1)

  manager.params.set({ seed: 2 })
  await vi.waitFor(() => expect(setups).toBe(2))
  manager.destroy()
})

it("drops an older async setup that finishes after a newer one", async () => {
  const unloads: string[] = []
  let renders = ""
  const slow = () => new Promise((r) => setTimeout(r, 30))
  const manager = await createSketch(mount(), () => () => {}, { dimensions: [100, 100] })

  const first = manager.reload(async () => {
    await slow()
    return { render: () => void (renders += "a"), unload: () => void unloads.push("a") }
  })
  const second = manager.reload(() => ({ render: () => void (renders += "b"), unload: () => void unloads.push("b") }))
  await Promise.all([first, second])

  expect(unloads).toEqual(["a"])
  manager.render()
  expect(renders.endsWith("b")).toBe(true)
  expect(renders).not.toContain("a")
  manager.destroy()
})

it("unloads an async setup that finishes after destroy, without rendering it", async () => {
  let finishSetup = () => {}
  const setup = new Promise<void>((resolve) => (finishSetup = resolve))
  let renders = 0
  let unloads = 0
  const manager = await createSketch(mount(), () => () => {}, { dimensions: [100, 100] })

  const reloading = manager.reload(async () => {
    await setup
    return { render: () => void renders++, unload: () => void unloads++ }
  })
  manager.destroy()
  finishSetup()
  await reloading

  expect(unloads).toBe(1)
  expect(renders).toBe(0)
})

describe("exporting params", () => {
  const withParams = (exportParams?: boolean) =>
    defineSketch({
      settings: { ...anim, duration: 0.2, exportParams },
      params: { size: param.number(2) },
      sketch: () => () => {},
    })

  it("adds params.json to a recording", async () => {
    const manager = await createSketch(mount(), withParams())
    manager.params.set({ size: 3 })
    const entries = unzipSync(
      new Uint8Array(await (await manager.record({ download: false, recordFormat: "zip" })).arrayBuffer()),
    )

    expect(JSON.parse(new TextDecoder().decode(entries["params.json"]))).toEqual({ time: 0, params: { size: 3 } })
    manager.destroy()
  })

  it("downloads a .json next to an exported frame, unless exportParams is false", async () => {
    const names: string[] = []
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download)
    })

    const manager = await createSketch(mount(), withParams())
    await manager.exportFrame()
    manager.update({ exportParams: false })
    await manager.exportFrame()

    expect(names.map((name) => name.replace(/^.* - /, ""))).toEqual(["sketch.png", "sketch.json", "sketch.png"])
    click.mockRestore()
    manager.destroy()
  })

  it("writes params into an SVG's metadata, unless exportParams is false", async () => {
    const manager = await createSketch(mount(), withParams())
    manager.params.set({ size: 3 })
    const svg = { download: false, encoding: "image/svg+xml" } as const
    const metadata = /<metadata id="canvascraft-params">([^<]*)<\/metadata>/

    const json = metadata.exec(await (await manager.exportFrame(svg)).text())?.[1]
    expect(JSON.parse(json ?? "")).toEqual({ time: 0, params: { size: 3 } })
    manager.update({ exportParams: false })
    expect(await (await manager.exportFrame(svg)).text()).not.toContain("<metadata")
    manager.destroy()
  })
})

describe("persisting params", () => {
  const sketch = (seen: number[]) =>
    defineSketch({
      settings: { name: "persist" },
      params: { count: param.int(3, { min: 1, max: 10 }) },
      sketch: () => (props) => void seen.push(props.params.count),
    })

  it("starts the next sketch with the values the last one had", async () => {
    const first = await createSketch(mount(), sketch([]))
    first.params.set({ count: 7 })
    first.destroy()

    const seen: number[] = []
    const second = await createSketch(mount(), sketch(seen))
    expect(second.params.values.count).toBe(7)
    expect(seen[0]).toBe(7)
    second.destroy()
  })

  it("keeps nothing when persistParams is false", async () => {
    const definition = sketch([])
    const off = { ...definition, settings: { ...definition.settings, persistParams: false } }
    const first = await createSketch(mount(), off)
    first.params.set({ count: 7 })
    first.destroy()

    const second = await createSketch(mount(), off)
    expect(second.params.values.count).toBe(3)
    expect(sessionStorage.length).toBe(0)
    second.destroy()
  })
})

describe("params history", () => {
  const definition = defineSketch({
    settings: { name: "history" },
    params: { count: param.int(3) },
    sketch: () => () => {},
  })

  it("undoes param changes and renders them", async () => {
    let renders = 0
    const manager = await createSketch(mount(), { ...definition, sketch: () => () => void renders++ })
    manager.params.set({ count: 5 })
    const before = renders
    manager.history.undo()
    expect(manager.params.values.count).toBe(3)
    await vi.waitFor(() => expect(renders).toBeGreaterThan(before))
    manager.destroy()
  })

  it("hotkeys save, undo, redo and revert", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {})
    const manager = await createSketch(mount(), definition)
    const press = (key: string, init: KeyboardEventInit = {}) =>
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key, code: `Key${key.toUpperCase()}`, ctrlKey: true, ...init }),
      )

    manager.params.set({ count: 5 })
    press("s")
    manager.params.set({ count: 6 })
    press("z")
    expect(manager.params.values.count).toBe(5)
    press("z", { shiftKey: true })
    expect(manager.params.values.count).toBe(6)
    press("z", { altKey: true })
    expect(manager.params.values.count).toBe(5)
    manager.destroy()
    info.mockRestore()
  })

  it("hotkeys still work from a focused slider, but not while typing in a field", async () => {
    const manager = await createSketch(mount(), definition)
    const slider = document.body.appendChild(Object.assign(document.createElement("input"), { type: "range" }))
    const field = document.body.appendChild(document.createElement("input"))
    const undo = (target: HTMLElement) =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key: "z", code: "KeyZ", ctrlKey: true, bubbles: true }))

    manager.params.set({ count: 5 })
    undo(field)
    expect(manager.params.values.count).toBe(5)
    undo(slider)
    expect(manager.params.values.count).toBe(3)
    manager.destroy()
  })

  it("keeps a saved copy for the next sketch with the same name", async () => {
    const first = await createSketch(mount(), definition)
    first.params.set({ count: 8 })
    first.history.save()
    first.destroy()
    sessionStorage.clear()

    const second = await createSketch(mount(), definition)
    expect(second.params.values.count).toBe(3)
    second.history.revert()
    expect(second.params.values.count).toBe(8)
    second.destroy()
  })
})

describe("supersampling", () => {
  const halves =
    ({ context }: SketchProps) =>
    () => {
      context.fillStyle = "white"
      context.fillRect(0, 0, 5.5, 10)
      context.fillRect(5.5, 0, 4.5, 10)
    }
  const settings = { dimensions: [10, 10], pixelRatio: 1, background: "black" } as const

  const seam = (canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(5, 5, 1, 1).data[0]!

  it("leaves a seam between touching shapes without it, and none with 2x", async () => {
    const plain = mount()
    const one = await createSketch(plain, halves, settings)
    expect(seam(plain)).toBeLessThan(250)

    const smooth = mount()
    const two = await createSketch(smooth, halves, { ...settings, supersample: 2 })
    expect([smooth.width, smooth.height]).toEqual([10, 10])
    expect(seam(smooth)).toBeGreaterThan(250)

    one.destroy()
    two.destroy()
  })

  it("can be turned on and off with update", async () => {
    const canvas = mount()
    const manager = await createSketch(canvas, halves, settings)
    manager.update({ supersample: 2 })
    expect(seam(canvas)).toBeGreaterThan(250)
    manager.update({ supersample: 1 })
    expect(seam(canvas)).toBeLessThan(250)
    manager.destroy()
  })

  it("is skipped for SVG exports", async () => {
    const manager = await createSketch(mount(), halves, { ...settings, supersample: 2 })
    const blob = await manager.exportFrame({ download: false, encoding: "image/svg+xml" })
    const svg = await blob.text()
    expect(svg).toContain(`<path d="M5.5 0L10 0L10 10L5.5 10Z" fill="white"/>`)
    manager.destroy()
  })
})
