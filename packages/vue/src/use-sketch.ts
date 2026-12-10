import { effect, readonly, ref, shallowReactive, shallowRef, stop, toValue, unref, watch } from "vue"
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
import type { MaybeRef, MaybeRefOrGetter, ReactiveEffectRunner, ShallowRef } from "vue"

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
 * What `<Sketch>`'s slot, its template ref and `useSketch` give you.
 *
 * @example
 * const { state, params, setParams } = useSketch(canvas, grid)
 * setParams({ count: params.count + 1 })
 */
export interface SketchControls<P extends ParamSchema = NoParams> {
  /**
   * The running sketch's manager, or `undefined` while it loads. A new one comes when the sketch is recreated, for
   * example after its params schema changes. Pass it to `createPanel` or any other plain-JS helper.
   *
   * @example
   * watch(controls.manager, (manager) => manager && console.log(manager.props.width))
   */
  manager: Readonly<ShallowRef<SketchManager<ContextType, P> | undefined>>
  /** Readonly, reactive sketch state. */
  state: Readonly<SketchState>
  /**
   * The params schema of the running sketch, reactive, so a panel can build one control per param. Empty for sketches
   * without params.
   *
   * @example
   * Object.entries(schema).map(([key, p]) => `${p.label ?? key}: ${p.kind}`)
   */
  schema: Readonly<P>
  /** Readonly, reactive param values. Change them with `setParams`. */
  params: Readonly<ParamValues<P>>
  /**
   * Changes params. Before the sketch has loaded, the values are kept and applied once it has.
   * Throws on a value that doesn't fit, like the core store.
   */
  setParams(changes: Partial<ParamValues<P>>): void
  /**
   * Puts params back to their starting values from the code, all of them or only `keys`. It's one undo step, and the
   * new values are kept like any change. Does nothing before the sketch has loaded.
   *
   * @example
   * resetParams()
   * resetParams(["count"])
   */
  resetParams(keys?: readonly (keyof P)[]): void
  /**
   * Loads params from saved JSON, like `manager.params.fromJSON`: plain values, or a whole `.json` file saved next to
   * an export. It's one undo step. Throws on a value that doesn't fit. Does nothing before the sketch has loaded.
   *
   * @example
   * loadParams(await file.text())
   */
  loadParams(json: string | Record<string, unknown>): void
  /**
   * Undo, redo, save and revert for the params, like `manager.history`. `begin` and `end` group changes into one undo
   * step, for example a whole slider drag. `canUndo`, `canRedo` and `saved` are reactive, so buttons can follow them.
   * Does nothing before the sketch has loaded.
   *
   * @example
   * history.begin()
   * setParams({ size: 4 })
   * setParams({ size: 5 })
   * history.end()
   * history.undo() // size is back to where the drag started
   */
  history: Pick<ParamHistory, "undo" | "redo" | "save" | "revert" | "begin" | "end" | "canUndo" | "canRedo" | "saved">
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
  recordFormat: p.settings.recordFormat ?? "zip",
  hotkeys: hotkeysOf(p.settings),
})

const notReady = () => Promise.reject(new Error("[canvascraft] Sketch is not ready yet"))

/** Options for `useSketch`. */
export interface UseSketchOptions {
  /** Redraw when reactive state read during render changes. Default: `true`. */
  reactive?: boolean
}

/** A sketch function, or a whole definition from `defineSketch`. */
export type SketchInput<T extends ContextType = "2d", P extends ParamSchema = NoParams> =
  SketchFn<T, P> | SketchDefinition<T, P>

/**
 * Runs a sketch on a canvas you render yourself. The sketch is created when the canvas mounts, reloaded when `sketch`
 * changes, updated when `settings` change, and destroyed on unmount. `sketch` can be a definition; then `settings`
 * are merged over the definition's own. Param values carry over when the sketch is recreated. `error` holds the last
 * thing that went wrong: loading, settings, or an export from a hotkey or a control.
 *
 * @example
 * const canvas = useTemplateRef<HTMLCanvasElement>("canvas")
 * const { manager, error, state, params, setParams } = useSketch(canvas, grid)
 */
export function useSketch<T extends ContextType = "2d", P extends ParamSchema = NoParams>(
  canvas: MaybeRefOrGetter<HTMLCanvasElement | null | undefined>,
  sketch: MaybeRef<SketchInput<T, P>>,
  settings: MaybeRefOrGetter<SketchSettingsFor<T>> = {} as SketchSettingsFor<T>,
  options: UseSketchOptions = {},
) {
  const resolve = (input: SketchInput<T, P> = unref(sketch)): SketchDefinition<T, P> =>
    typeof input === "function"
      ? { sketch: input, settings: toValue(settings), params: {} as P }
      : { sketch: input.sketch, settings: { ...input.settings, ...toValue(settings) }, params: input.params }
  const shapeOf = (schema: ParamSchema) => JSON.stringify(schema)

  const manager = shallowRef<SketchManager<T, P>>()
  const params = shallowReactive(
    Object.fromEntries(Object.entries(resolve().params).map(([key, p]) => [key, p.value])),
  ) as ParamValues<P>
  const schema = shallowReactive({ ...resolve().params }) as P
  const historyState = shallowReactive({ canUndo: false, canRedo: false, saved: false })
  const generation = ref(0)
  let carried: Record<string, unknown> = {}
  const error = shallowRef<unknown>()
  const state = shallowReactive<SketchState>({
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
    recordFormat: "zip",
    hotkeys: resolveHotkeys(undefined),
  })

  const fail = (err: unknown) => {
    error.value = err
    console.error(err)
  }

  watch(
    [() => toValue(canvas), generation],
    ([element], _previous, onCleanup) => {
      if (!element) return

      let cancelled = false
      let current: SketchManager<T, P> | undefined
      let unsubscribe: (() => void) | undefined
      let unsubscribeParams: (() => void) | undefined
      let unsubscribeErrors: (() => void) | undefined
      let unsubscribeHistory: (() => void) | undefined
      let runner: ReactiveEffectRunner | undefined

      const wrapRender =
        options.reactive === false
          ? undefined
          : (draw: () => void) => {
              if (runner) runner()
              else runner = effect(draw, { scheduler: () => current?.props.requestRender() })
            }

      onCleanup(() => {
        cancelled = true
        if (runner) stop(runner)
        unsubscribe?.()
        unsubscribeParams?.()
        unsubscribeErrors?.()
        unsubscribeHistory?.()
        Object.assign(historyState, { canUndo: false, canRedo: false, saved: false })
        if (current) carried = current.params.toJSON()
        current?.destroy()
        if (manager.value === current) manager.value = undefined
      })

      error.value = undefined
      const initial = resolve()
      createSketch(element, initial, { wrapRender })
        .then((created) => {
          if (cancelled) {
            created.destroy()
            return
          }
          current = created
          manager.value = created
          unsubscribe = created.subscribe((props) => Object.assign(state, pickState(props)))
          unsubscribeErrors = created.onError((err) => (error.value = err))
          const syncHistory = () => {
            const { canUndo, canRedo, saved } = created.history
            Object.assign(historyState, { canUndo, canRedo, saved })
          }
          unsubscribeHistory = created.history.subscribe(syncHistory)
          syncHistory()

          const kept = Object.entries(carried).filter(([key]) => key in created.params.schema)
          carried = {}
          for (const key of Object.keys(params)) delete (params as Record<string, unknown>)[key]
          try {
            created.params.set(Object.fromEntries(kept) as Partial<ParamValues<P>>)
          } catch (err) {
            console.warn(err)
          }
          Object.assign(params, created.params.values)
          for (const key of Object.keys(schema)) delete (schema as Record<string, unknown>)[key]
          Object.assign(schema, created.params.schema)
          unsubscribeParams = created.params.subscribe((values) => Object.assign(params, values))

          const latest = resolve()
          if (shapeOf(latest.params) !== shapeOf(initial.params)) generation.value++
          if (latest.settings !== initial.settings) created.update(latest.settings, { replace: true })
          if (latest.sketch !== initial.sketch) return created.reload(latest.sketch)
        })
        .catch(fail)
    },
    { immediate: true, flush: "post" },
  )

  const contextOf = (s: SketchSettingsFor<T>): ContextType => s.context ?? "2d"
  let lastContext = contextOf(resolve().settings)

  watch(
    [() => unref(sketch), () => toValue(settings)],
    ([nextInput], [previousInput]) => {
      const next = resolve(nextInput)
      const previous = resolve(previousInput)
      const nextSettings = next.settings
      const context = contextOf(nextSettings)
      if (context !== lastContext) {
        lastContext = context
        queueMicrotask(() => {
          if (manager.value && manager.value.props.settings.context !== nextSettings.context) {
            console.warn("[canvascraft] `context` changed: render a new <canvas> (e.g. with :key) to apply it")
          }
        })
        return
      }

      const current = manager.value
      if (!current) return
      if (shapeOf(next.params) !== shapeOf(previous.params)) {
        generation.value++
        return
      }
      try {
        current.update(nextSettings, { replace: true })
      } catch (err) {
        fail(err)
        return
      }
      if (next.sketch !== previous.sketch) current.reload(next.sketch).catch(fail)
    },
    { deep: true },
  )

  const report = (pending: Promise<Blob>) =>
    pending.catch((err: unknown) => {
      if (!(err instanceof DOMException && err.name === "AbortError")) error.value = err
      throw err
    })

  const controls: SketchControls<P> = {
    manager,
    state: readonly(state),
    schema: readonly(schema) as Readonly<P>,
    params: readonly(params) as Readonly<ParamValues<P>>,
    setParams: (changes) => {
      if (manager.value) manager.value.params.set(changes)
      else {
        Object.assign(params, changes)
        Object.assign(carried, changes)
      }
    },
    resetParams: (keys) => manager.value?.params.reset(keys),
    loadParams: (json) => manager.value?.params.fromJSON(json),
    history: {
      undo: () => manager.value?.history.undo(),
      redo: () => manager.value?.history.redo(),
      save: () => manager.value?.history.save(),
      revert: () => manager.value?.history.revert() ?? false,
      begin: () => manager.value?.history.begin(),
      end: () => manager.value?.history.end(),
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
    play: () => manager.value?.play(),
    pause: () => manager.value?.pause(),
    togglePlay: () => manager.value?.togglePlay(),
    render: () => manager.value?.render(),
    exportFrame: (options) => report(manager.value?.exportFrame(options) ?? notReady()),
    record: (options) => report(manager.value?.record(options) ?? notReady()),
    seek: (time) => manager.value?.seek(time),
  }

  return { error, ...controls, manager }
}
