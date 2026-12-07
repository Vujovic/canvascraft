import { afterEach, expect, it, vi } from "vitest"
import { unzipSync } from "fflate"

import { createSketch } from "./create-sketch"

const mount = (width = 400, height = 300) => {
  const parent = document.createElement("div")
  parent.style.cssText = `width: ${width}px; height: ${height}px`
  const canvas = document.createElement("canvas")
  parent.append(canvas)
  document.body.append(parent)
  return canvas
}

afterEach(() => document.body.replaceChildren())

it("sizes the canvas from dimensions and renders on load", async () => {
  const canvas = mount()
  let renders = 0
  const manager = await createSketch(canvas, () => () => void renders++, { dimensions: [200, 100], pixelRatio: 1 })

  expect([canvas.width, canvas.height]).toEqual([200, 100])
  expect(renders).toBeGreaterThanOrEqual(1)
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

  const zip = await manager.record({ download: false })
  const entries = unzipSync(new Uint8Array(await zip.arrayBuffer()))

  expect(Object.keys(entries).sort()).toEqual(["0.png", "1.png", "2.png", "3.png", "4.png"])
  expect(entries["4.png"]?.subarray(0, 4)).toEqual(new Uint8Array([137, 80, 78, 71])) // PNG signature
  expect(frames).toEqual([0, 1, 2, 3, 4])
  expect([manager.props.recording, manager.props.time]).toEqual([false, 0.3])
  manager.destroy()
})

it("requestRender batches calls into one render on the next frame", async () => {
  let renders = 0
  const manager = await createSketch(mount(), () => () => void renders++, { dimensions: [100, 100] })
  await new Promise((r) => setTimeout(r, 50)) // lets the first ResizeObserver render happen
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
