import { flushSync } from "svelte"
import { afterEach, describe, expect, it, vi } from "vitest"
import { defineSketch, param } from "@canvascraft/core"

import { useSketch } from "./use-sketch.svelte.js"

import type { ParamSchema, SketchSettings } from "@canvascraft/core"
import type { SketchControls, SketchInput } from "./use-sketch.svelte.js"

const fixed = { dimensions: [200, 100], pixelRatio: 1 } as const

const mount = <P extends ParamSchema>(sketch: SketchInput<"2d", P>, settings: SketchSettings = fixed) => {
  const parent = document.createElement("div")
  parent.style.cssText = "width: 400px; height: 300px"
  document.body.append(parent)
  let canvas = $state<HTMLCanvasElement>()
  let controls!: SketchControls<P>
  const unmount = $effect.root(() => {
    controls = useSketch<"2d", P>(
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

describe("updates", () => {
  const mountLive = (first: SketchInput, settings: SketchSettings = fixed) => {
    let current = $state.raw(first)
    let overrides = $state(settings)
    const parent = document.createElement("div")
    parent.style.cssText = "width: 400px; height: 300px"
    document.body.append(parent)
    const canvas = document.createElement("canvas")
    parent.append(canvas)
    let controls!: SketchControls
    const unmount = $effect.root(() => {
      controls = useSketch<"2d">(
        () => canvas,
        () => current,
        () => overrides,
      )
    })
    flushSync()
    return {
      controls,
      canvas,
      unmount,
      setSketch: (next: SketchInput) => ((current = next), flushSync()),
      settings: () => overrides,
      setSettings: (next: SketchSettings) => ((overrides = next), flushSync()),
    }
  }

  it("applies new settings, also a change inside them", async () => {
    const { controls, canvas, settings, setSettings, unmount } = mountLive(() => () => {}, { ...fixed })
    await vi.waitFor(() => expect(controls.manager).toBeDefined())

    setSettings({ dimensions: [300, 150], pixelRatio: 1 })
    await vi.waitFor(() => expect([canvas.width, canvas.height]).toEqual([300, 150]))
    settings().dimensions = [120, 60]
    flushSync()
    await vi.waitFor(() => expect([canvas.width, canvas.height]).toEqual([120, 60]))
    unmount()
  })

  it("reloads when the sketch changes", async () => {
    const unloads: string[] = []
    const make = (name: string) => () => ({ render: () => {}, unload: () => void unloads.push(name) })
    const { controls, setSketch, unmount } = mountLive(make("a"))
    await vi.waitFor(() => expect(controls.manager).toBeDefined())
    const first = controls.manager

    setSketch(make("b"))
    await vi.waitFor(() => expect(unloads).toEqual(["a"]))
    expect(controls.manager).toBe(first)
    unmount()
    await vi.waitFor(() => expect(unloads).toEqual(["a", "b"]))
  })

  it("applies a sketch swapped while the first one is still loading", async () => {
    const loads: string[] = []
    const slow = async () => {
      await new Promise((r) => setTimeout(r, 50))
      loads.push("slow")
      return () => {}
    }
    const fast = () => {
      loads.push("fast")
      return () => {}
    }

    const { setSketch, unmount } = mountLive(slow)
    setSketch(fast)
    await vi.waitFor(() => expect(loads).toEqual(["slow", "fast"]))
    unmount()
  })

  it("warns when the context changes", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    const { controls, setSettings, unmount } = mountLive(() => () => {})
    await vi.waitFor(() => expect(controls.manager).toBeDefined())

    setSettings({ ...fixed, context: "webgl2" } as unknown as SketchSettings)
    await vi.waitFor(() => expect(warn).toHaveBeenCalledWith(expect.stringContaining("`context` changed")))
    unmount()
  })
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

  const loaded = async <P extends ParamSchema>(sketch: SketchInput<"2d", P>) => {
    const mounted = mount(sketch)
    mounted.attach()
    await vi.waitFor(() => expect(mounted.controls.manager).toBeDefined())
    return mounted
  }

  it("exposes reactive params that start from the defaults", () => {
    const { controls, unmount } = mount(define())
    expect(controls.params).toEqual({ size: 1, count: 3 })
    expect(controls.schema.size).toMatchObject({ kind: "number", value: 1, max: 10 })

    const seen: number[] = []
    const stop = $effect.root(() => {
      $effect(() => void seen.push(controls.params.size))
    })
    flushSync()
    controls.setParams({ size: 2 })
    flushSync()
    expect(seen).toEqual([1, 2])
    stop()
    unmount()
  })

  it("applies values set before the sketch has loaded", async () => {
    const { controls, attach, unmount } = mount(define())
    controls.setParams({ size: 4 })
    attach()
    await vi.waitFor(() => expect(controls.manager?.params.values.size).toBe(4))
    expect(controls.params.size).toBe(4)
    unmount()
  })

  it("setParams renders with the new value, and reload params run setup again", async () => {
    let setups = 0
    const seen: number[] = []
    const { controls, unmount } = await loaded(define(() => setups++, seen))
    expect(setups).toBe(1)

    controls.setParams({ size: 20 })
    await vi.waitFor(() => expect(seen.at(-1)).toBe(10))
    expect(controls.params.size).toBe(10)

    controls.setParams({ count: 4 })
    await vi.waitFor(() => expect(setups).toBe(2))
    unmount()
  })

  it("keeps matching values when the params schema changes", async () => {
    let current = $state.raw(define() as unknown as SketchInput<"2d", ParamSchema>)
    const canvas = document.createElement("canvas")
    document.body.append(canvas)
    let controls!: SketchControls<ParamSchema>
    const unmount = $effect.root(() => {
      controls = useSketch(
        () => canvas,
        () => current,
      )
    })
    flushSync()
    await vi.waitFor(() => expect(controls.manager).toBeDefined())
    controls.setParams({ size: 5 })

    current = defineSketch({
      settings: fixed,
      params: { size: param.number(1, { min: 0, max: 10 }), color: param.color("red") },
      sketch: () => () => {},
    }) as unknown as SketchInput<"2d", ParamSchema>
    flushSync()
    await vi.waitFor(() => expect(controls.params).toEqual({ size: 5, color: "red" }))
    expect(Object.keys(controls.schema)).toEqual(["size", "color"])
    expect(controls.schema).toMatchObject({ color: { kind: "color" } })
    unmount()
  })

  it("resetParams and loadParams change the values", async () => {
    const { controls, unmount } = await loaded(define())

    controls.setParams({ size: 6 })
    controls.resetParams()
    expect(controls.params.size).toBe(1)
    controls.loadParams({ time: 0, params: { size: 3 } })
    expect(controls.params.size).toBe(3)
    unmount()
  })

  it("history groups changes into one undo step", async () => {
    const { controls, unmount } = await loaded(define())

    controls.history.begin()
    controls.setParams({ size: 4 })
    controls.setParams({ size: 5 })
    controls.history.end()
    controls.history.undo()
    expect(controls.params.size).toBe(1)
    controls.history.redo()
    expect(controls.params.size).toBe(5)
    unmount()
  })

  it("history flags are reactive", async () => {
    const { controls, unmount } = await loaded(define())
    const seen: string[] = []
    const stop = $effect.root(() => {
      $effect(() => {
        const { canUndo, canRedo, saved } = controls.history
        seen.push(`${canUndo} ${canRedo} ${saved}`)
      })
    })
    flushSync()
    expect(seen).toEqual(["false false false"])

    controls.setParams({ size: 2 })
    flushSync()
    expect(seen.at(-1)).toBe("true false false")
    controls.history.undo()
    flushSync()
    expect(seen.at(-1)).toBe("false true false")
    controls.history.save()
    flushSync()
    expect(seen.at(-1)).toBe("false true true")
    stop()
    unmount()
  })

  it("state.hotkeys shows the keys in use", async () => {
    const { controls, unmount } = await loaded(
      defineSketch({ ...define(), settings: { ...fixed, hotkeys: { togglePlay: "p", record: false } } }),
    )
    await vi.waitFor(() =>
      expect(controls.state.hotkeys).toMatchObject({ togglePlay: "p", record: false, undo: "mod+z" }),
    )
    unmount()
  })

  it("starts from values kept from the last visit", async () => {
    const first = await loaded(define())
    first.controls.setParams({ size: 7 })
    first.unmount()
    document.body.replaceChildren()

    const { controls, unmount } = await loaded(define())
    expect(controls.params.size).toBe(7)
    unmount()
  })
})
