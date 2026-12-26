import { untrack } from "svelte"
import { createSketch, resolveHotkeys } from "@canvascraft/core"

import type {
  ContextType,
  ExportFrameOptions,
  HotkeyAction,
  ImageEncoding,
  NoParams,
  ParamHistory,
  ParamSchema,
  ParamValues,
  RecordFormat,
  RecordOptions,
  SketchDefinition,
  SketchFn,
  SketchManager,
  SketchProps,
  SketchSettingsFor,
} from "@canvascraft/core"

/** The reactive part of a sketch's props, for templates. Updates every frame while playing. */
export interface SketchState {
  time: number
  frame: number
  playhead: number
  fps: number
  duration: number
  totalFrames: number
  playing: boolean
  exporting: boolean
  recording: boolean
  width: number
  height: number
  canvasWidth: number
  canvasHeight: number
  animate: boolean
  /** Image format for exports, from `settings.encoding`. */
  encoding: ImageEncoding
  /** Pixel ratio of exports, from `settings.exportPixelRatio`. */
  exportPixelRatio: number
  /** What `record()` saves, from `settings.recordFormat`. */
  recordFormat: RecordFormat
  /** The key each action really uses, after `settings.hotkeys`; `false` when it has none. */
  hotkeys: Readonly<Record<HotkeyAction, string | false>>
}

/**
 * What `useSketch` gives you. `manager` and `error` are reactive getters, so read them from the object instead of
 * destructuring them.
 *
 * @example
 * const sketch = useSketch(() => canvas, () => grid)
 * $effect(() => console.log(sketch.state.playing))
 */
export interface SketchControls<P extends ParamSchema = NoParams> {
  /**
   * The running sketch's manager, or `undefined` while it loads. A new one comes when the sketch is recreated. Pass it
   * to `createPanel` or any other plain-JS helper.
   *
   * @example
   * $effect(() => sketch.manager && console.log(sketch.manager.props.width))
   */
  readonly manager: SketchManager<ContextType, P> | undefined
  /** The last thing that went wrong: loading, or an export from a hotkey or a control. */
  readonly error: unknown
  /** Readonly, reactive sketch state. */
  readonly state: Readonly<SketchState>
  /**
   * The params schema of the running sketch, reactive, so a panel can build one control per param. Empty for sketches
   * without params.
   *
   * @example
   * Object.entries(sketch.schema).map(([key, p]) => `${p.label ?? key}: ${p.kind}`)
   */
  readonly schema: Readonly<P>
  /** Readonly, reactive param values. Change them with `setParams`. */
  readonly params: Readonly<ParamValues<P>>
  /**
   * Changes params. Before the sketch has loaded, the values are kept and applied once it has.
   * Throws on a value that doesn't fit, like the core store.
   *
   * @example
   * sketch.setParams({ count: sketch.params.count + 1 })
   */
  setParams(changes: Partial<ParamValues<P>>): void
  /**
   * Puts params back to their starting values from the code, all of them or only `keys`. It's one undo step, and the
   * new values are kept like any change. Does nothing before the sketch has loaded.
   *
   * @example
   * sketch.resetParams(["count"])
   */
  resetParams(keys?: readonly (keyof P)[]): void
  /**
   * Loads params from saved JSON, like `manager.params.fromJSON`: plain values, or a whole `.json` file saved next to
   * an export. It's one undo step. Throws on a value that doesn't fit. Does nothing before the sketch has loaded.
   *
   * @example
   * sketch.loadParams(await file.text())
   */
  loadParams(json: string | Record<string, unknown>): void
  /**
   * Undo, redo, save and revert for the params, like `manager.history`. `begin` and `end` group changes into one undo
   * step, for example a whole slider drag. `canUndo`, `canRedo` and `saved` are reactive, so buttons can follow them.
   * Does nothing before the sketch has loaded.
   *
   * @example
   * sketch.history.begin()
   * sketch.setParams({ size: 4 })
   * sketch.setParams({ size: 5 })
   * sketch.history.end()
   * sketch.history.undo()
   */
  readonly history: Pick<
    ParamHistory,
    "undo" | "redo" | "save" | "revert" | "begin" | "end" | "canUndo" | "canRedo" | "saved"
  >
  /** Starts the loop. */
  play(): void
  /** Stops the loop. */
  pause(): void
  /** Plays when paused, pauses when playing. */
  togglePlay(): void
  /** Renders right away. */
  render(): void
  /** Saves one frame; rejects if the sketch hasn't loaded yet or the export fails (which also sets `error`). */
  exportFrame(options?: ExportFrameOptions): Promise<Blob>
  /** Records the loop; rejects if the sketch hasn't loaded yet or the recording fails (which also sets `error`). */
  record(options?: RecordOptions): Promise<Blob>
  /** Jumps to a time in seconds and renders. */
  seek(time: number): void
}

/** A sketch function, or a whole definition from `defineSketch`. */
export type SketchInput<T extends ContextType = "2d", P extends ParamSchema = NoParams> =
  SketchFn<T, P> | SketchDefinition<T, P>

const hotkeysBySettings = new WeakMap<object, Record<HotkeyAction, string | false>>()

const hotkeysOf = (settings: SketchProps<ContextType>["settings"]) => {
  let hotkeys = hotkeysBySettings.get(settings)
  if (!hotkeys) {
    hotkeys = resolveHotkeys(settings.hotkeys)
    hotkeysBySettings.set(settings, hotkeys)
  }
  return hotkeys
}

const pickState = <T extends ContextType>(p: SketchProps<T>): SketchState => ({
  time: p.time,
  frame: p.frame,
  playhead: p.playhead,
  fps: p.fps,
  duration: p.duration,
  totalFrames: p.totalFrames,
  playing: p.playing,
  exporting: p.exporting,
  recording: p.recording,
  width: p.width,
  height: p.height,
  canvasWidth: p.canvasWidth,
  canvasHeight: p.canvasHeight,
  animate: p.settings.animate ?? false,
  encoding: p.settings.encoding ?? "image/png",
  exportPixelRatio: p.settings.exportPixelRatio ?? 1,
  recordFormat: p.settings.recordFormat ?? "mp4",
  hotkeys: hotkeysOf(p.settings),
})

const shallowState = <S extends object>(initial: S): S => {
  const target = {} as S
  for (const key of Object.keys(initial) as (keyof S)[]) {
    let value = $state.raw(initial[key])
    Object.defineProperty(target, key, {
      enumerable: true,
      get: () => value,
      set: (next: S[keyof S]) => (value = next),
    })
  }
  return target
}

const touch = (value: unknown) => {
  if (Array.isArray(value)) value.forEach(touch)
  else if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    Object.values(value).forEach(touch)
  }
}

const shapeOf = (schema: ParamSchema) => JSON.stringify(schema)

const contextOf = (settings: { context?: ContextType }): ContextType => settings.context ?? "2d"

const notReady = () => Promise.reject(new Error("[canvascraft] Sketch is not ready yet"))

/**
 * Runs a sketch on a canvas you render yourself. Call it while a component initialises. The sketch is created once
 * the canvas exists, reloaded when `sketch` gives a new function, updated when `settings` change, and destroyed with
 * the component. It's created in an effect, so nothing runs during server-side rendering. `sketch` can be a
 * definition; then `settings` are merged over the definition's own. A new params schema recreates the sketch, and
 * param values carry over.
 *
 * @example
 * let canvas = $state<HTMLCanvasElement>()
 * const sketch = useSketch(() => canvas, () => grid)
 */
export function useSketch<T extends ContextType = "2d", P extends ParamSchema = NoParams>(
  canvas: () => HTMLCanvasElement | null | undefined,
  sketch: () => SketchInput<T, P>,
  settings: () => SketchSettingsFor<T> = () => ({}) as SketchSettingsFor<T>,
): SketchControls<P> {
  const resolve = (input = sketch(), overrides = settings()): SketchDefinition<T, P> =>
    typeof input === "function"
      ? { sketch: input, settings: overrides, params: {} as P }
      : { sketch: input.sketch, settings: { ...input.settings, ...overrides }, params: input.params }
  const valuesOf = (schema: P) =>
    Object.fromEntries(Object.entries(schema).map(([key, p]) => [key, p.value])) as ParamValues<P>

  const first = untrack(() => resolve())
  let manager = $state.raw<SketchManager<T, P>>()
  let live: SketchManager<T, P> | undefined
  let error = $state.raw<unknown>()
  let schema = $state.raw<P>({ ...first.params })
  let params = $state.raw<ParamValues<P>>(valuesOf(first.params))
  let generation = $state(0)
  let carried: Record<string, unknown> = {}
  const historyState = shallowState({ canUndo: false, canRedo: false, saved: false })
  const state = shallowState<SketchState>({
    time: 0,
    frame: 0,
    playhead: 0,
    fps: 0,
    duration: 0,
    totalFrames: 0,
    playing: false,
    exporting: false,
    recording: false,
    width: 0,
    height: 0,
    canvasWidth: 0,
    canvasHeight: 0,
    animate: false,
    encoding: "image/png",
    exportPixelRatio: 1,
    recordFormat: "mp4",
    hotkeys: resolveHotkeys(undefined),
  })

  const fail = (err: unknown) => {
    error = err
    console.error(err)
  }

  $effect(() => {
    const element = canvas()
    void generation
    if (!element) return

    let cancelled = false
    let current: SketchManager<T, P> | undefined
    const unsubscribers: (() => void)[] = []

    untrack(() => {
      error = undefined
      const input = sketch()
      const overrides = settings()
      const initial = resolve(input, overrides)
      createSketch(element, initial)
        .then((created) => {
          if (cancelled) {
            created.destroy()
            return
          }
          current = created
          live = created
          manager = created

          const syncHistory = () => {
            const { canUndo, canRedo, saved } = created.history
            Object.assign(historyState, { canUndo, canRedo, saved })
          }
          unsubscribers.push(
            created.subscribe((props) => Object.assign(state, pickState(props))),
            created.onError((err) => (error = err)),
            created.history.subscribe(syncHistory),
          )
          syncHistory()

          const kept = Object.entries(carried).filter(([key]) => key in created.params.schema)
          carried = {}
          try {
            created.params.set(Object.fromEntries(kept) as Partial<ParamValues<P>>)
          } catch (err) {
            console.warn(err)
          }
          schema = { ...created.params.schema }
          params = { ...created.params.values }
          unsubscribers.push(created.params.subscribe((values) => (params = { ...values })))

          const latestInput = sketch()
          const latestOverrides = settings()
          if (latestInput === input && latestOverrides === overrides) return
          const latest = resolve(latestInput, latestOverrides)
          if (shapeOf(latest.params) !== shapeOf(initial.params)) {
            generation++
            return
          }
          created.update(latest.settings, { replace: true })
          if (latest.sketch !== initial.sketch) return created.reload(latest.sketch)
        })
        .catch(fail)
    })

    return () => {
      cancelled = true
      for (const unsubscribe of unsubscribers) unsubscribe()
      Object.assign(historyState, { canUndo: false, canRedo: false, saved: false })
      if (current) carried = current.params.toJSON()
      current?.destroy()
      if (live === current) {
        live = undefined
        manager = undefined
      }
    }
  })

  let previous: { input: SketchInput<T, P>; overrides: SketchSettingsFor<T> } | undefined
  let lastContext = contextOf(first.settings)

  $effect(() => {
    const input = sketch()
    const overrides = settings()
    touch(overrides)
    const before = previous
    previous = { input, overrides }
    if (!before) return

    untrack(() => {
      const next = resolve(input, overrides)
      const context = contextOf(next.settings)
      if (context !== lastContext) {
        lastContext = context
        queueMicrotask(() => {
          if (live && live.props.settings.context !== next.settings.context) {
            console.warn("[canvascraft] `context` changed: render a new <canvas> (e.g. in a {#key} block) to apply it")
          }
        })
        return
      }

      if (!live) return
      const last = resolve(before.input, before.overrides)
      if (shapeOf(next.params) !== shapeOf(last.params)) {
        generation++
        return
      }
      try {
        live.update(next.settings, { replace: true })
      } catch (err) {
        fail(err)
        return
      }
      if (next.sketch !== last.sketch) live.reload(next.sketch).catch(fail)
    })
  })

  const report = (pending: Promise<Blob>) =>
    pending.catch((err: unknown) => {
      if (!(err instanceof DOMException && err.name === "AbortError")) error = err
      throw err
    })

  return {
    get manager() {
      return manager
    },
    get error() {
      return error
    },
    state,
    get schema() {
      return schema
    },
    get params() {
      return params
    },
    setParams: (changes) => {
      if (live) live.params.set(changes)
      else {
        params = { ...params, ...changes }
        Object.assign(carried, changes)
      }
    },
    resetParams: (keys) => live?.params.reset(keys),
    loadParams: (json) => live?.params.fromJSON(json),
    history: {
      undo: () => live?.history.undo(),
      redo: () => live?.history.redo(),
      save: () => live?.history.save(),
      revert: () => live?.history.revert() ?? false,
      begin: () => live?.history.begin(),
      end: () => live?.history.end(),
      get canUndo() {
        return historyState.canUndo
      },
      get canRedo() {
        return historyState.canRedo
      },
      get saved() {
        return historyState.saved
      },
    },
    play: () => live?.play(),
    pause: () => live?.pause(),
    togglePlay: () => live?.togglePlay(),
    render: () => live?.render(),
    exportFrame: (options) => report(live?.exportFrame(options) ?? notReady()),
    record: (options) => report(live?.record(options) ?? notReady()),
    seek: (time) => live?.seek(time),
  }
}
