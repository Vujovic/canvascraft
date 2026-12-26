import { untrack } from "svelte"
import { createSketch, resolveHotkeys } from "@canvascraft/core"

import type {
  ContextType,
  ExportFrameOptions,
  HotkeyAction,
  ImageEncoding,
  NoParams,
  ParamSchema,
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

const notReady = () => Promise.reject(new Error("[canvascraft] Sketch is not ready yet"))

/**
 * Runs a sketch on a canvas you render yourself. Call it while a component initialises. The sketch is created once
 * the canvas exists, recreated when `canvas` gives a new element, and destroyed with the component. It's created in an
 * effect, so nothing runs during server-side rendering. `sketch` can be a definition; then `settings` are merged over
 * the definition's own.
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
  const resolve = (): SketchDefinition<T, P> => {
    const input = sketch()
    return typeof input === "function"
      ? { sketch: input, settings: settings(), params: {} as P }
      : { sketch: input.sketch, settings: { ...input.settings, ...settings() }, params: input.params }
  }

  let manager = $state.raw<SketchManager<T, P>>()
  let live: SketchManager<T, P> | undefined
  let error = $state.raw<unknown>()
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
    if (!element) return

    let cancelled = false
    let current: SketchManager<T, P> | undefined
    let unsubscribe: (() => void) | undefined
    let unsubscribeErrors: (() => void) | undefined

    untrack(() => {
      error = undefined
      createSketch(element, resolve())
        .then((created) => {
          if (cancelled) {
            created.destroy()
            return
          }
          current = created
          live = created
          manager = created
          unsubscribe = created.subscribe((props) => Object.assign(state, pickState(props)))
          unsubscribeErrors = created.onError((err) => (error = err))
        })
        .catch(fail)
    })

    return () => {
      cancelled = true
      unsubscribe?.()
      unsubscribeErrors?.()
      current?.destroy()
      if (live === current) {
        live = undefined
        manager = undefined
      }
    }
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
    play: () => manager?.play(),
    pause: () => manager?.pause(),
    togglePlay: () => manager?.togglePlay(),
    render: () => manager?.render(),
    exportFrame: (options) => report(manager?.exportFrame(options) ?? notReady()),
    record: (options) => report(manager?.record(options) ?? notReady()),
    seek: (time) => manager?.seek(time),
  }
}
