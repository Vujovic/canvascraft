import { canvasToBlob, downloadBlob, extensionFor, timestamp, zipBlobs } from "./export"
import { computeLayout } from "./layout"
import { computeTiming } from "./timing"

import type {
  ContextMap,
  ContextType,
  RecordOptions,
  SketchFn,
  SketchHooks,
  SketchProps,
  SketchSettings,
} from "./types"

export interface SketchManager<T extends ContextType = "2d"> {
  readonly props: SketchProps<T>
  play(): void
  pause(): void
  togglePlay(): void
  render(): void
  update(settings: SketchSettings<T>): void
  exportFrame(options?: { download?: boolean }): Promise<Blob>
  record(options?: RecordOptions): Promise<Blob>
  reload(sketch: SketchFn<T>): Promise<void>
  destroy(): void
  subscribe(listener: (props: SketchProps<T>) => void): () => void
  seek(time: number): void
}

type AnyContext = ContextMap[ContextType]

const MAX_DELTA = 0.1

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))

const instances: object[] = []

const activate = (id: object) => {
  const index = instances.indexOf(id)
  if (index !== -1) instances.splice(index, 1)
  instances.push(id)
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
  let settings: SketchSettings<T> = { ...initialSettings }
  const id = {}
  const contextType: ContextType = settings.context ?? "2d"
  const context = canvas.getContext(contextType, settings.attributes) as AnyContext | null
  if (!context)
    throw new Error(
      `[canvascraft] Could not get a "${contextType}" context (unsupported, or this canvas already has another type)`,
    )

  const parent = canvas.parentElement
  if (!parent) throw new Error("[canvascraft] Canvas must be attached to the DOM")

  const props = { canvas, context, settings } as SketchProps<T>
  let hooks: SketchHooks<T> = {}

  // Loop state
  let rafId = 0
  let pendingRender = 0
  let lastNow = 0
  let accumulated = 0
  let recordController: AbortController | undefined
  const listeners = new Set<(props: SketchProps<T>) => void>()
  const notify = () => {
    for (const listener of listeners) listener(props)
  }

  // Layout
  const resize = () => {
    const layout = computeLayout(
      settings,
      parent.clientWidth,
      parent.clientHeight,
      window.devicePixelRatio,
      props.exporting,
    )
    if (canvas.width !== layout.canvasWidth) canvas.width = layout.canvasWidth
    if (canvas.height !== layout.canvasHeight) canvas.height = layout.canvasHeight
    canvas.style.width = `${layout.styleWidth}px`
    canvas.style.height = `${layout.styleHeight}px`
    Object.assign(props, layout)
    hooks.resize?.(props)
  }

  // Timing
  const setTime = (rawTime: number) => {
    const { ended, ...timing } = computeTiming(rawTime, settings)
    Object.assign(props, timing)
    if (ended) pause()
  }

  // Rendering
  const draw = () => {
    if (!hooks.render) return
    if (context instanceof CanvasRenderingContext2D) {
      const { background } = settings
      if (background) {
        context.save()
        if (background === "transparent") {
          context.clearRect(0, 0, canvas.width, canvas.height)
        } else {
          context.fillStyle = background
          context.fillRect(0, 0, canvas.width, canvas.height)
        }
        context.restore()
      }

      context.save()
      context.scale(props.scaleX, props.scaleY)
      hooks.render(props)
      context.restore()
    } else {
      context.viewport(0, 0, canvas.width, canvas.height)
      hooks.render(props)
    }
  }

  const render = () => {
    if (!hooks.render) return
    if (options.wrapRender) options.wrapRender(draw)
    else draw()
    notify()
  }

  const requestRender = () => {
    if (props.playing || pendingRender) return
    pendingRender = requestAnimationFrame(() => {
      pendingRender = 0
      render()
    })
  }

  let pixelRatioQuery: MediaQueryList | undefined

  const watchPixelRatio = () => {
    pixelRatioQuery?.removeEventListener("change", onPixelRatioChange)
    pixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    pixelRatioQuery.addEventListener("change", onPixelRatioChange)
  }

  const onPixelRatioChange = () => {
    watchPixelRatio()
    if (props.exporting) return
    resize()
    if (!props.playing) render()
  }

  // Loading
  const load = async (fn: SketchFn<T>) => {
    hooks.unload?.(props)
    hooks = {}
    const result = await fn(props)
    hooks = typeof result === "function" ? { render: result } : result
    hooks.resize?.(props)
    render()
  }

  // Loop
  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick)

    accumulated += (now - lastNow) / 1000
    lastNow = now

    if (settings.fps && accumulated < 1 / settings.fps - 0.002) return

    props.deltaTime = Math.min(accumulated, MAX_DELTA)
    accumulated = 0
    setTime(props.time + props.deltaTime)
    render()
  }

  const play = () => {
    if (props.playing || props.recording) return
    if (props.time >= props.duration) setTime(0)
    props.playing = true
    lastNow = performance.now()
    accumulated = 0
    cancelAnimationFrame(pendingRender)
    pendingRender = 0
    rafId = requestAnimationFrame(tick)
    notify()
  }

  const pause = () => {
    props.playing = false
    cancelAnimationFrame(rafId)
    notify()
  }

  const togglePlay = () => (props.playing ? pause() : play())

  const seek = (time: number) => {
    if (props.recording) return
    props.deltaTime = 0
    setTime(time)
    render()
  }

  const update = (next: SketchSettings<T>) => {
    if ((next.context ?? "2d") !== contextType) {
      throw new Error("[canvascraft] `context` cannot change on an existing canvas; create a new one")
    }
    if (props.recording) throw new Error("[canvascraft] Cannot update settings while recording")

    const wasAnimated = settings.animate
    settings = { ...next }
    props.settings = settings

    resize()
    setTime(props.time)

    if (settings.animate && !wasAnimated && settings.playing !== false) play()
    else if (!settings.animate && props.playing) pause()

    if (!props.playing) render()

    notify()
  }

  const subscribe = (listener: (props: SketchProps<T>) => void) => {
    listeners.add(listener)
    listener(props)
    return () => {
      listeners.delete(listener)
    }
  }

  // Export
  const filename = () => {
    const name = settings.name ?? "sketch"
    return settings.timestamp === false ? name : `${timestamp()} - ${name}`
  }

  const exportFrame = async ({ download = true } = {}) => {
    if (props.recording) throw new Error("[canvascraft] Cannot export while recording")

    const encoding = settings.encoding ?? "image/png"

    props.exporting = true
    resize()
    render()
    const pending = canvasToBlob(canvas, encoding, settings.encodingQuality)

    props.exporting = false
    resize()
    render()

    const blob = await pending
    if (download) downloadBlob(blob, `${filename()}.${extensionFor(encoding)}`)
    return blob
  }

  const record = async ({ download = true, onProgress, signal }: RecordOptions = {}) => {
    if (!Number.isFinite(props.totalFrames)) throw new Error("[canvascraft] record() needs a `duration`")
    if (props.recording) throw new Error("[canvascraft] Already recording")

    const encoding = settings.encoding ?? "image/png"
    const ext = extensionFor(encoding)
    const total = props.totalFrames
    const digits = String(total - 1).length
    const frames: { name: string; blob: Blob }[] = []

    const wasPlaying = props.playing
    const savedTime = props.time

    pause()
    props.recording = true
    props.exporting = true
    resize()
    setTime(0)
    hooks.begin?.(props)

    try {
      for (let i = 0; i < total; i++) {
        signal?.throwIfAborted()

        setTime(i / props.fps)
        props.deltaTime = i === 0 ? 0 : 1 / props.fps
        render()

        const blob = await canvasToBlob(canvas, encoding, settings.encodingQuality)
        frames.push({ name: `${String(i).padStart(digits, "0")}.${ext}`, blob })
        onProgress?.((i + 1) / total)
      }
    } finally {
      hooks.end?.(props)
      props.recording = false
      props.exporting = false
      resize()
      setTime(savedTime)
      props.deltaTime = 0
      render()
      if (wasPlaying) play()
    }

    const zip = await zipBlobs(frames)
    if (download) downloadBlob(zip, `${filename()}.zip`)
    return zip
  }

  // Hotkeys
  const onKeyDown = (e: KeyboardEvent) => {
    if (instances.at(-1) !== id) return
    if (settings.hotkeys === false || isTyping(e.target)) return

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault()
      if (e.shiftKey) {
        recordController = new AbortController()
        console.info("[canvascraft] Recording… (Esc to cancel)")
        record({ signal: recordController.signal })
          .then(() => console.info("[canvascraft] Recording done"))
          .catch((err) =>
            err instanceof DOMException && err.name === "AbortError"
              ? console.info("[canvascraft] Recording cancelled")
              : console.error(err),
          )
      } else {
        exportFrame().catch(console.error)
      }
    } else if (e.key === "Escape" && props.recording) {
      recordController?.abort()
    } else if (e.code === "Space" && settings.animate) {
      e.preventDefault()
      togglePlay()
    }
  }

  // Start
  Object.assign(props, {
    play,
    pause,
    togglePlay,
    render: requestRender,
    playing: false,
    exporting: false,
    recording: false,
    deltaTime: 0,
  })
  resize()
  setTime(0)
  await load(sketch)

  const observer = new ResizeObserver(() => {
    if (props.exporting) return
    resize()
    if (!props.playing) render()
  })
  observer.observe(parent)

  window.addEventListener("keydown", onKeyDown)

  const onPointerDown = () => activate(id)
  canvas.addEventListener("pointerdown", onPointerDown)
  activate(id)
  watchPixelRatio()

  if (settings.animate && settings.playing !== false) play()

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
    destroy: () => {
      pause()
      cancelAnimationFrame(pendingRender)
      hooks.unload?.(props)
      hooks = {}
      observer.disconnect()
      pixelRatioQuery?.removeEventListener("change", onPixelRatioChange)
      window.removeEventListener("keydown", onKeyDown)
      canvas.removeEventListener("pointerdown", onPointerDown)
      const index = instances.indexOf(id)
      if (index !== -1) instances.splice(index, 1)
    },
    subscribe,
    seek,
  }
}
