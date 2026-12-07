import {
  createSketch,
  type ContextType,
  type RecordOptions,
  type SketchFn,
  type SketchManager,
  type SketchProps,
  type SketchSettings,
} from "@canvascraft/core"
import {
  effect,
  readonly,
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

export interface SketchControls {
  state: Readonly<SketchState>
  play(): void
  pause(): void
  togglePlay(): void
  render(): void
  exportFrame(options?: { download?: boolean }): Promise<Blob>
  record(options?: RecordOptions): Promise<Blob>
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

export interface UseSketchOptions {
  reactive?: boolean
}

export function useSketch<T extends ContextType = "2d">(
  canvas: MaybeRefOrGetter<HTMLCanvasElement | null | undefined>,
  sketch: MaybeRef<SketchFn<T>>,
  settings: MaybeRefOrGetter<SketchSettings<T>> = {},
  options: UseSketchOptions = {},
) {
  const manager = shallowRef<SketchManager<T>>()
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
    () => toValue(canvas),
    (element, _previous, onCleanup) => {
      if (!element) return

      let cancelled = false
      let current: SketchManager<T> | undefined
      let unsubscribe: (() => void) | undefined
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
        current?.destroy()
        if (manager.value === current) manager.value = undefined
      })

      error.value = undefined
      const initialSketch = unref(sketch)
      const initialSettings = toValue(settings)
      createSketch(element, unref(sketch), toValue(settings), { wrapRender })
        .then((created) => {
          if (cancelled) {
            created.destroy()
            return
          }
          current = created
          manager.value = created
          unsubscribe = created.subscribe((props) => Object.assign(state, pickState(props)))

          const latestSettings = toValue(settings)
          if (latestSettings !== initialSettings) created.update(latestSettings, { replace: true })
          const latestSketch = unref(sketch)
          if (latestSketch !== initialSketch) return created.reload(latestSketch)
        })
        .catch(fail)
    },
    { immediate: true, flush: "post" },
  )

  const contextOf = (s: SketchSettings<T>): ContextType => s.context ?? "2d"
  let lastContext = contextOf(toValue(settings))

  watch(
    [() => unref(sketch), () => toValue(settings)],
    ([nextSketch, nextSettings], [previousSketch]) => {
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
      try {
        current.update(nextSettings, { replace: true })
      } catch (err) {
        fail(err)
        return
      }
      if (nextSketch !== previousSketch) current.reload(nextSketch).catch(fail)
    },
    { deep: true },
  )

  const controls: SketchControls = {
    state: readonly(state),
    play: () => manager.value?.play(),
    pause: () => manager.value?.pause(),
    togglePlay: () => manager.value?.togglePlay(),
    render: () => manager.value?.render(),
    exportFrame: (options) => manager.value?.exportFrame(options) ?? notReady(),
    record: (options) => manager.value?.record(options) ?? notReady(),
    seek: (time) => manager.value?.seek(time),
  }

  return { manager, error, ...controls }
}
