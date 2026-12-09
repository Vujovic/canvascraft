import {
  createSketch,
  type ContextType,
  type NoParams,
  type ParamSchema,
  type ParamValues,
  type RecordOptions,
  type SketchDefinition,
  type SketchFn,
  type SketchManager,
  type SketchProps,
  type SketchSettingsFor,
} from "@canvascraft/core"
import {
  effect,
  readonly,
  ref,
  shallowReactive,
  shallowRef,
  stop,
  toValue,
  unref,
  watch,
  type MaybeRef,
  type MaybeRefOrGetter,
  type ReactiveEffectRunner,
} from "vue"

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
}

/**
 * What `<Sketch>`'s slot, its template ref and `useSketch` give you. Exported as `SketchControlsApi`.
 *
 * @example
 * const { state, params, setParams } = useSketch(canvas, grid)
 * setParams({ count: params.count + 1 })
 */
export interface SketchControls<P extends ParamSchema = NoParams> {
  /** Readonly, reactive sketch state. */
  state: Readonly<SketchState>
  /** Readonly, reactive param values. Change them with `setParams`. */
  params: Readonly<ParamValues<P>>
  /**
   * Changes params. Before the sketch has loaded, the values are kept and applied once it has.
   * Throws on a value that doesn't fit, like the core store.
   */
  setParams(changes: Partial<ParamValues<P>>): void
  /** Starts the loop. */
  play(): void
  /** Stops the loop. */
  pause(): void
  /** Plays when paused, pauses when playing. */
  togglePlay(): void
  /** Renders right away. */
  render(): void
  /** Saves one frame; rejects if the sketch hasn't loaded yet or the export fails (which also sets `error`). */
  exportFrame(options?: { download?: boolean }): Promise<Blob>
  /** Records the loop; rejects if the sketch hasn't loaded yet or the recording fails (which also sets `error`). */
  record(options?: RecordOptions): Promise<Blob>
  /** Jumps to a time in seconds and renders. */
  seek(time: number): void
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
  const generation = ref(0)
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

          const kept = Object.entries(params).filter(([key]) => key in created.params.schema)
          for (const key of Object.keys(params)) delete (params as Record<string, unknown>)[key]
          try {
            created.params.set(Object.fromEntries(kept) as Partial<ParamValues<P>>)
          } catch (err) {
            console.warn(err)
          }
          Object.assign(params, created.params.values)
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
    state: readonly(state),
    params: readonly(params) as Readonly<ParamValues<P>>,
    setParams: (changes) => {
      if (manager.value) manager.value.params.set(changes)
      else Object.assign(params, changes)
    },
    play: () => manager.value?.play(),
    pause: () => manager.value?.pause(),
    togglePlay: () => manager.value?.togglePlay(),
    render: () => manager.value?.render(),
    exportFrame: (options) => report(manager.value?.exportFrame(options) ?? notReady()),
    record: (options) => report(manager.value?.record(options) ?? notReady()),
    seek: (time) => manager.value?.seek(time),
  }

  return { manager, error, ...controls }
}
