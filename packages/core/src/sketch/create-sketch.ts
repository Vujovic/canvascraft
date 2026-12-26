import { createParamHistory, type ParamHistory } from "../params/history"
import { persistParams } from "../params/persist"
import { createParamStore, type ParamStore } from "../params/store"
import { createAudio } from "./audio"
import { createEmitter } from "./events"
import { createExporter } from "./exporter"
import { createHotkeys } from "./hotkeys"
import { createLoop } from "./loop"
import { createPointer } from "./pointer"
import { createRenderer } from "./renderer"
import { createViewport } from "./viewport"

import type { NoParams, ParamSchema } from "../params/params"
import type { SketchDefinition } from "./define"
import type { SketchState } from "./state"
import type {
  AudioControls,
  ContextMap,
  ContextType,
  ExportFrameOptions,
  RecordOptions,
  SketchFn,
  SketchProps,
  SketchSettings,
  SketchSettingsFor,
} from "./types"

/**
 * Controls a running sketch. `createSketch` resolves to one.
 *
 * @example
 * const manager = await createSketch(canvas, sketch, { animate: true, duration: 4 })
 * manager.pause()
 * manager.seek(2)
 */
export interface SketchManager<T extends ContextType = "2d", P extends ParamSchema = NoParams> {
  /** The live props, the same object every hook receives. */
  readonly props: SketchProps<T, P>
  /**
   * The sketch's params. Setting one renders again, or runs setup again for params marked `reload`.
   *
   * @example
   * manager.params.set({ count: 20 })
   */
  readonly params: ParamStore<P>
  /**
   * Undo, redo, save and revert for the params. The saved copy goes to `localStorage` unless `persistParams` is
   * `false`.
   *
   * @example
   * manager.params.set({ count: 20 })
   * manager.history.undo()
   */
  readonly history: ParamHistory
  /**
   * Volume, mute and source for `settings.audio`.
   *
   * @example
   * manager.audio.muted = !manager.audio.muted
   */
  readonly audio: AudioControls
  /** Starts the loop, from the start if it had ended. Does nothing while recording. */
  play(): void
  /** Stops the loop. */
  pause(): void
  /** Plays when paused, pauses when playing. */
  togglePlay(): void
  /** Renders right away. To render on the next frame instead, use `props.requestRender()`. */
  render(): void
  /**
   * Changes settings. Merges into the current ones unless `replace` is set. Throws if `context` would change or
   * while recording.
   *
   * @example
   * manager.update({ background: "black" })
   */
  update(settings: SketchSettings<T>, options?: UpdateOptions): void
  /**
   * Renders one frame at export size and returns it. Downloads it unless `download` is `false`. `encoding`,
   * `encodingQuality` and `exportPixelRatio` change this export only.
   *
   * @example
   * const blob = await manager.exportFrame({ download: false })
   * await manager.exportFrame({ encoding: "image/jpeg", exportPixelRatio: 2 })
   */
  exportFrame(options?: ExportFrameOptions): Promise<Blob>
  /**
   * Renders every frame of `duration` at `fps` into a zip of numbered images. Needs a `duration`.
   *
   * @example
   * await manager.record({ onProgress: (p) => console.log(p) })
   */
  record(options?: RecordOptions): Promise<Blob>
  /** Unloads the current sketch and runs a new one on the same canvas, for hot reload. */
  reload(sketch: SketchFn<T, P>): Promise<void>
  /** Stops everything, unloads the sketch and removes all listeners. */
  destroy(): void
  /**
   * Calls `listener` now and whenever props change (each frame, play, pause, settings). Returns an unsubscribe.
   *
   * @example
   * const off = manager.subscribe(({ frame }) => console.log(frame))
   */
  subscribe(listener: (props: SketchProps<T, P>) => void): () => void
  /** Jumps to `time` in seconds and renders. Does nothing while recording. */
  seek(time: number): void
  /**
   * Calls `listener` when an export or recording started by a hotkey fails, like an `SvgExportError`. Calls you make
   * yourself reject instead. Returns an unsubscribe. The error is logged to the console either way.
   *
   * @example
   * manager.onError((error) => showToast(error instanceof Error ? error.message : String(error)))
   */
  onError(listener: (error: unknown) => void): () => void
  /**
   * Calls `listener` when a recording works, but comes out different from what was asked for, like a zip because the
   * browser can't record an MP4. Returns an unsubscribe. The message is logged to the console either way.
   *
   * @example
   * manager.onWarning((message) => showToast(message))
   */
  onWarning(listener: (message: string) => void): () => void
}

/** Options for `manager.update()`. */
export interface UpdateOptions {
  /**
   * Replace all settings instead of merging. Keys left out go back to their defaults.
   * @default false
   */
  replace?: boolean
}

/** Options for framework bindings. */
export interface CreateSketchOptions {
  /** Runs around each draw, so a framework can track what the sketch reads. The Vue package uses it. */
  wrapRender?: (draw: () => void) => void
}

/**
 * Runs a sketch on a canvas. The canvas must be inside an element, whose size it follows.
 *
 * @example
 * const manager = await createSketch(canvas, grid) // a definition from `defineSketch`
 * manager.params.set({ count: 20 })
 */
export function createSketch<T extends ContextType = "2d", P extends ParamSchema = NoParams>(
  canvas: HTMLCanvasElement,
  definition: SketchDefinition<T, P>,
  options?: CreateSketchOptions,
): Promise<SketchManager<T, P>>
/**
 * Runs a sketch function with its settings, for sketches without params.
 *
 * @example
 * const manager = await createSketch(document.querySelector("canvas")!, ({ context }) => ({ width, height }) => {
 *   context.fillRect(0, 0, width / 2, height / 2)
 * })
 */
export function createSketch<T extends ContextType = "2d">(
  canvas: HTMLCanvasElement,
  sketch: SketchFn<T>,
  settings?: SketchSettingsFor<T>,
  options?: CreateSketchOptions,
): Promise<SketchManager<T>>
export function createSketch(
  canvas: HTMLCanvasElement,
  input: SketchFn<ContextType, ParamSchema> | SketchDefinition<ContextType, ParamSchema>,
  settingsOrOptions?: SketchSettingsFor<ContextType> | CreateSketchOptions,
  options: CreateSketchOptions = {},
): Promise<SketchManager<ContextType, ParamSchema>> {
  if (typeof input === "function") {
    return start(canvas, input, (settingsOrOptions ?? {}) as SketchSettingsFor<ContextType>, {}, options)
  }
  return start(canvas, input.sketch, input.settings, input.params, (settingsOrOptions ?? {}) as CreateSketchOptions)
}

async function start<T extends ContextType, P extends ParamSchema>(
  canvas: HTMLCanvasElement,
  sketch: SketchFn<T, P>,
  initialSettings: SketchSettingsFor<T>,
  schema: P,
  options: CreateSketchOptions,
): Promise<SketchManager<T, P>> {
  const contextType: ContextType = initialSettings.context ?? "2d"
  const context = canvas.getContext(contextType, initialSettings.attributes) as ContextMap[ContextType] | null
  if (!context)
    throw new Error(
      `[canvascraft] Could not get a "${contextType}" context (unsupported, or this canvas already has another type)`,
    )

  checkEncoding(initialSettings, contextType)

  const parent = canvas.parentElement
  if (!parent) throw new Error("[canvascraft] Canvas must be attached to the DOM")

  const params = createParamStore(schema)
  const keys = Object.keys(schema)
  const storageKey = `${initialSettings.name ?? "sketch"}:${keys.join(",")}`
  const persist = initialSettings.persistParams !== false && keys.length > 0
  const stopPersisting = persist ? persistParams(params, `canvascraft:params:${storageKey}`) : undefined
  const history = createParamHistory(params, {
    saveTo: persist ? { storage: localStorage, key: `canvascraft:saved:${storageKey}` } : undefined,
  })
  const props = { canvas, context, settings: { ...initialSettings }, params: params.values } as SketchProps<T, P>
  const state: SketchState<T, P> = { canvas, context, parent, props, settings: props.settings, hooks: {} }

  const changes = createEmitter<SketchProps<T, P>>()
  const notify = () => changes.emit(props)
  const errors = createEmitter<unknown>()
  const reportError = (error: unknown) => {
    console.error(error)
    errors.emit(error)
  }
  const warnings = createEmitter<string>()
  const warn = (message: string) => {
    console.warn(`[canvascraft] ${message}`)
    warnings.emit(message)
  }

  const pointer = createPointer(state, () => requestRender())
  const wrapRender = (draw: () => void) => pointer.track(() => (options.wrapRender ? options.wrapRender(draw) : draw()))

  const { render } = createRenderer(state, { wrapRender, notify })
  const viewport = createViewport(state, () => {
    if (!props.playing) render()
  })
  const { resize } = viewport
  const audio = createAudio(state, { onError: reportError, onChange: notify })
  const loop = createLoop(state, { render, notify, clock: audio })
  const { play, pause, togglePlay, seek, setTime, requestRender } = loop
  const { exportFrame, record } = createExporter(state, { resize, render, setTime, play, pause, warn })
  const hotkeys = createHotkeys(state, { exportFrame, record, togglePlay, history, onError: reportError })

  let current = sketch
  let loads = 0
  const load = async (fn: SketchFn<T, P>) => {
    const run = ++loads
    current = fn
    state.hooks.unload?.(props)
    state.hooks = {}
    const result = await fn(props)
    const hooks = typeof result === "function" ? { render: result } : result
    if (run !== loads) {
      hooks.unload?.(props)
      return
    }
    state.hooks = hooks
    state.hooks.resize?.(props)
    render()
  }

  const onParamsChange = (changed: (keyof P)[]) => {
    if (changed.some((key) => schema[key]?.reload)) load(current).catch(console.error)
    else requestRender()
  }

  let audioLoading = Promise.resolve()

  const update = (next: SketchSettings<T>, { replace = false }: UpdateOptions = {}) => {
    const merged = replace ? { ...next } : { ...state.settings, ...next }
    if ((merged.context ?? "2d") !== contextType) {
      throw new Error("[canvascraft] `context` cannot change on an existing canvas; create a new one")
    }
    if (props.recording) throw new Error("[canvascraft] Cannot update settings while recording")
    checkEncoding(merged, contextType)

    const wasAnimated = state.settings.animate
    const audioChanged = merged.audio !== state.settings.audio
    state.settings = merged
    props.settings = merged

    resize()
    setTime(props.time)

    if (state.settings.animate && !wasAnimated && state.settings.playing !== false) play()
    else if (!state.settings.animate && props.playing) pause()

    if (!props.playing) render()

    notify()

    if (audioChanged) {
      audioLoading = audio.load(merged.audio).then(() => {
        setTime(props.time)
        if (!props.playing) render()
        notify()
      })
    }
  }

  const audioControls: AudioControls = {
    get volume() {
      return audio.volume
    },
    set volume(value) {
      audio.volume = value
    },
    get muted() {
      return audio.muted
    },
    set muted(value) {
      audio.muted = value
    },
    setSource: (source) => {
      if (source === state.settings.audio) return audioLoading
      update({ audio: source })
      return audioLoading
    },
  }

  const subscribe = (listener: (props: SketchProps<T, P>) => void) => {
    const unsubscribe = changes.subscribe(listener)
    listener(props)
    return unsubscribe
  }

  const destroy = () => {
    loads++
    loop.stop()
    audio.destroy()
    state.hooks.unload?.(props)
    state.hooks = {}
    viewport.stop()
    hotkeys.stop()
    pointer.stop()
    unsubscribeParams()
    stopPersisting?.()
    history.stop()
  }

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
  await audio.load(state.settings.audio)
  resize()
  setTime(0)
  pointer.start()
  await load(sketch)

  viewport.start()
  hotkeys.start()
  const unsubscribeParams = params.subscribe((_, changed) => onParamsChange(changed))
  if (state.settings.animate && state.settings.playing !== false) play()

  return {
    props,
    params,
    history,
    audio: audioControls,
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
    onError: errors.subscribe,
    onWarning: warnings.subscribe,
  }
}

const checkEncoding = (settings: SketchSettings<ContextType>, contextType: ContextType) => {
  if (settings.encoding === "image/svg+xml" && contextType !== "2d") {
    throw new Error(`[canvascraft] SVG export needs a 2D context, this sketch uses "${contextType}"`)
  }
}
