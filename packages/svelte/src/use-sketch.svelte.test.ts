import { flushSync } from "svelte"
import { afterEach, expect, it, vi } from "vitest"

import { useSketch } from "./use-sketch.svelte.js"

import type { SketchFn, SketchSettings } from "@canvascraft/core"
import type { SketchControls } from "./use-sketch.svelte.js"

const fixed = { dimensions: [200, 100], pixelRatio: 1 } as const

const mount = (sketch: SketchFn, settings: SketchSettings = fixed) => {
  const parent = document.createElement("div")
  parent.style.cssText = "width: 400px; height: 300px"
  document.body.append(parent)
  let canvas = $state<HTMLCanvasElement>()
  let controls!: SketchControls
  const unmount = $effect.root(() => {
    controls = useSketch(
      () => canvas,
      () => sketch,
      () => settings,
    )
  })
  const attach = () => {
    const element = document.createElement("canvas")
    parent.append(element)
    canvas = element
    flushSync()
    return element
  }
  return { controls, attach, unmount, swap: (next?: HTMLCanvasElement) => ((canvas = next), flushSync()) }
}

afterEach(() => {
  sessionStorage.clear()
  document.body.replaceChildren()
})

it("waits for the canvas, then creates the sketch", async () => {
  const setup = vi.fn(() => () => {})
  const { controls, attach, unmount } = mount(setup)
  flushSync()

  expect(setup).not.toHaveBeenCalled()
  expect(controls.manager).toBeUndefined()

  const canvas = attach()
  await vi.waitFor(() => expect(controls.manager).toBeDefined())
  expect(setup).toHaveBeenCalledOnce()
  expect(canvas.width).toBe(200)
  unmount()
})

it("fills the state and follows play and pause", async () => {
  const { controls, attach, unmount } = mount(() => () => {}, { ...fixed, animate: true, duration: 2 })
  attach()

  await vi.waitFor(() => expect(controls.state.playing).toBe(true))
  expect(controls.state).toMatchObject({ width: 200, height: 100, duration: 2, animate: true })

  controls.pause()
  await vi.waitFor(() => expect(controls.state.playing).toBe(false))
  controls.seek(1)
  await vi.waitFor(() => expect(controls.state.time).toBe(1))
  controls.togglePlay()
  await vi.waitFor(() => expect(controls.state.playing).toBe(true))
  unmount()
})

it("destroys the sketch on unmount and recreates it on a new canvas", async () => {
  const unloads: number[] = []
  let loads = 0
  const { controls, attach, swap, unmount } = mount(() => {
    const id = ++loads
    return { render: () => {}, unload: () => void unloads.push(id) }
  })

  attach()
  await vi.waitFor(() => expect(controls.manager).toBeDefined())
  const first = controls.manager

  attach()
  await vi.waitFor(() => expect(controls.manager).not.toBe(first))
  await vi.waitFor(() => expect(unloads).toEqual([1]))

  swap(undefined)
  expect(controls.manager).toBeUndefined()
  await vi.waitFor(() => expect(unloads).toEqual([1, 2]))

  attach()
  await vi.waitFor(() => expect(controls.manager).toBeDefined())
  unmount()
  await vi.waitFor(() => expect(unloads).toEqual([1, 2, 3]))
})

it("destroys a sketch that finishes loading after unmount", async () => {
  const unload = vi.fn()
  const { attach, unmount } = mount(async () => {
    await new Promise((r) => setTimeout(r, 50))
    return { render: () => {}, unload }
  })

  attach()
  unmount()
  await vi.waitFor(() => expect(unload).toHaveBeenCalledOnce())
})

it("doesn't recreate the sketch when state read during setup changes", async () => {
  let size = $state(1)
  const setup = vi.fn(() => {
    void size
    return () => {}
  })
  const { controls, attach, unmount } = mount(setup)

  attach()
  await vi.waitFor(() => expect(controls.manager).toBeDefined())
  size = 2
  flushSync()
  expect(setup).toHaveBeenCalledOnce()
  unmount()
})

it("keeps load errors in error", async () => {
  const problem = new Error("boom")
  vi.spyOn(console, "error").mockImplementation(() => {})
  const { controls, attach, unmount } = mount(() => {
    throw problem
  })

  attach()
  await vi.waitFor(() => expect(controls.error).toBe(problem))
  unmount()
})

it("rejects exports before the sketch has loaded", async () => {
  const { controls, unmount } = mount(() => () => {})

  await expect(controls.exportFrame()).rejects.toThrow("not ready")
  await expect(controls.record()).rejects.toThrow("not ready")
  unmount()
})
