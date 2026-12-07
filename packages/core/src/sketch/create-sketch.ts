import { createEmitter } from "./events"
import { createExporter } from "./exporter"
import { createHotkeys } from "./hotkeys"
import { createLoop } from "./loop"
import { createRenderer } from "./renderer"
import { createViewport } from "./viewport"

import type { SketchState } from "./state"
import type { ContextMap, ContextType, RecordOptions, SketchFn, SketchProps, SketchSettings } from "./types"

export interface SketchManager<T extends ContextType = "2d"> {
  readonly props: SketchProps<T>
  play(): void
  pause(): void
  togglePlay(): void
  render(): void
  update(settings: SketchSettings<T>, options?: UpdateOptions): void
  exportFrame(options?: { download?: boolean }): Promise<Blob>
  record(options?: RecordOptions): Promise<Blob>
  reload(sketch: SketchFn<T>): Promise<void>
  destroy(): void
  subscribe(listener: (props: SketchProps<T>) => void): () => void
  seek(time: number): void
}

/** Options for `manager.update()`. */
export interface UpdateOptions {
  /**
   * Replace all settings instead of merging. Keys left out go back to their defaults.
   * @default false
   */
  replace?: boolean
}

export interface CreateSketchOptions {
  wrapRender?: (draw: () => void) => void
}

export async function createSketch<T extends ContextType = "2d">(
  canvas: HTMLCanvasElement,
  sketch: SketchFn<T>,
  initialSettings: SketchSettings<T> = {},
  options: CreateSketchOptions = {},
): Promise<SketchManager<T>> {
  // Setup

  const contextType: ContextType = initialSettings.context ?? "2d"
  const context = canvas.getContext(contextType, initialSettings.attributes) as ContextMap[ContextType] | null
  if (!context)
    throw new Error(
      `[canvascraft] Could not get a "${contextType}" context (unsupported, or this canvas already has another type)`,
    )

  const parent = canvas.parentElement
  if (!parent) throw new Error("[canvascraft] Canvas must be attached to the DOM")

  const props = { canvas, context, settings: { ...initialSettings } } as SketchProps<T>
  const state: SketchState<T> = { canvas, context, parent, props, settings: props.settings, hooks: {} }

  // Modules

  const changes = createEmitter<SketchProps<T>>()
  const notify = () => changes.emit(props)

  const { render } = createRenderer(state, { wrapRender: options.wrapRender, notify })
  const viewport = createViewport(state, () => {
    if (!props.playing) render()
  })
  const { resize } = viewport
  const loop = createLoop(state, { render, notify })
  const { play, pause, togglePlay, seek, setTime, requestRender } = loop
  const { exportFrame, record } = createExporter(state, { resize, render, setTime, play, pause })
  const hotkeys = createHotkeys(state, { exportFrame, record, togglePlay })

  // Manager

  const load = async (fn: SketchFn<T>) => {
    state.hooks.unload?.(props)
    state.hooks = {}
    const result = await fn(props)
    state.hooks = typeof result === "function" ? { render: result } : result
    state.hooks.resize?.(props)
    render()
  }

  const update = (next: SketchSettings<T>, { replace = false }: UpdateOptions = {}) => {
    const merged = replace ? { ...next } : { ...state.settings, ...next }
    if ((merged.context ?? "2d") !== contextType) {
      throw new Error("[canvascraft] `context` cannot change on an existing canvas; create a new one")
    }
    if (props.recording) throw new Error("[canvascraft] Cannot update settings while recording")

    const wasAnimated = state.settings.animate
    state.settings = merged
    props.settings = merged

    resize()
    setTime(props.time)

    if (state.settings.animate && !wasAnimated && state.settings.playing !== false) play()
    else if (!state.settings.animate && props.playing) pause()

    if (!props.playing) render()

    notify()
  }

  const subscribe = (listener: (props: SketchProps<T>) => void) => {
    const unsubscribe = changes.subscribe(listener)
    listener(props)
    return unsubscribe
  }

  const destroy = () => {
    loop.stop()
    state.hooks.unload?.(props)
    state.hooks = {}
    viewport.stop()
    hotkeys.stop()
  }

  // Start

  Object.assign(props, {
    play,
    pause,
    togglePlay,
    requestRender,
    playing: false,
    exporting: false,
    recording: false,
    deltaTime: 0,
  })
  resize()
  setTime(0)
  await load(sketch)

  viewport.start()
  hotkeys.start()
  if (state.settings.animate && state.settings.playing !== false) play()

  return {
    props,
    play,
    pause,
    togglePlay,
    render,
    exportFrame,
    record,
    reload: load,
    update,
    destroy,
    subscribe,
    seek,
  }
}
