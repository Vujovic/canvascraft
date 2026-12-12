import { Zip, ZipPassThrough } from "fflate"

import { canvasToBlob, downloadBlob, extensionFor, timestamp } from "./export"
import { createGifWriter, createHistogram } from "./gif"
import { createSvgRecorder, redirectContext, SvgExportError } from "./svg"
import { recordPath2D } from "./svg-path2d"

import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType, ExportFrameOptions, ExportOverrides, RecordOptions } from "./types"

/** Saves single frames and records whole animations. */
export interface Exporter {
  /** Renders one frame at export size and returns it as an image. Downloads it unless `download` is `false`. */
  exportFrame: (options?: ExportFrameOptions) => Promise<Blob>
  /**
   * Renders every frame of the animation and returns them as a zip or a GIF, as `recordFormat` says. Downloads it unless
   * `download` is `false`.
   */
  record: (options?: RecordOptions) => Promise<Blob>
}

/** What the exporter needs from the rest of the sketch. */
export interface ExporterCallbacks {
  resize: () => void
  render: () => void
  setTime: (time: number) => void
  play: () => void
  pause: () => void
}

/** Creates the `Exporter`. Internal: both functions restore the sketch's size, time and playback when done. */
export function createExporter<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { resize, render, setTime, play, pause }: ExporterCallbacks,
): Exporter {
  const { canvas, context, props } = state

  const filename = () => {
    const name = state.settings.name ?? "sketch"
    return state.settings.timestamp === false ? name : `${timestamp()} - ${name}`
  }

  const paramsJson = () => {
    if (state.settings.exportParams === false || Object.keys(props.params).length === 0) return undefined
    return JSON.stringify({ time: props.time, params: props.params }, null, 2)
  }

  const paramsFile = () => {
    const json = paramsJson()
    return json === undefined ? undefined : new Blob([json], { type: "application/json" })
  }

  const renderSvg = (frame?: number) => {
    if (!(context instanceof CanvasRenderingContext2D)) throw new Error("[canvascraft] SVG export needs a 2D context")
    const recorder = createSvgRecorder(props.width, props.height, props.units, props.scaleX)
    recorder.context.scale(1 / props.scaleX, 1 / props.scaleY)
    const restore = redirectContext(context, recorder.context)
    const restorePath2D = recordPath2D()
    try {
      render()
    } finally {
      restorePath2D()
      restore()
    }
    const unsupported = recorder.unsupported()
    if (unsupported.length) throw new SvgExportError(unsupported, frame)
    return new Blob([recorder.toSvg(paramsJson())], { type: "image/svg+xml" })
  }

  const withOverrides = async <R>(
    overrides: ExportOverrides & Pick<RecordOptions, "recordFormat">,
    run: () => Promise<R>,
  ) => {
    const own = state.settings
    const defined = Object.entries(overrides).filter(([, value]) => value !== undefined)
    if (defined.length === 0) return run()
    const merged = { ...own, ...Object.fromEntries(defined) }
    state.settings = merged
    props.settings = merged
    try {
      return await run()
    } finally {
      if (state.settings === merged) {
        state.settings = own
        props.settings = own
      }
    }
  }

  const exportFrame = ({ download = true, encoding, encodingQuality, exportPixelRatio }: ExportFrameOptions = {}) =>
    withOverrides({ encoding, encodingQuality, exportPixelRatio }, () => exportCurrent(download))

  const exportCurrent = async (download: boolean) => {
    if (props.recording) throw new Error("[canvascraft] Cannot export while recording")

    const encoding = state.settings.encoding ?? "image/png"

    props.exporting = true
    resize()
    let pending: Promise<Blob>
    try {
      if (encoding === "image/svg+xml") {
        pending = Promise.resolve(renderSvg())
      } else {
        render()
        pending = canvasToBlob(canvas, encoding, state.settings.encodingQuality)
      }
    } finally {
      props.exporting = false
      resize()
      render()
    }

    const blob = await pending
    if (download) {
      const name = filename()
      downloadBlob(blob, `${name}.${extensionFor(encoding)}`)
      const sidecar = paramsFile()
      if (sidecar) downloadBlob(sidecar, `${name}.json`)
    }
    return blob
  }

  const seekFrame = (i: number, fps: number) => {
    setTime(i / fps)
    props.deltaTime = i === 0 ? 0 : 1 / fps
  }

  const recordZip = async ({ onProgress, signal }: RecordOptions, sidecar?: Blob) => {
    const encoding = state.settings.encoding ?? "image/png"
    const ext = extensionFor(encoding)
    const total = props.totalFrames
    const digits = String(total - 1).length
    const encoder = createZipEncoder()
    if (sidecar) await encoder.add("params.json", sidecar)

    for (let i = 0; i < total; i++) {
      signal?.throwIfAborted()
      seekFrame(i, props.fps)
      let blob: Blob
      if (encoding === "image/svg+xml") {
        blob = renderSvg(i)
      } else {
        render()
        blob = await canvasToBlob(canvas, encoding, state.settings.encodingQuality)
      }
      await encoder.add(`${String(i).padStart(digits, "0")}.${ext}`, blob)
      onProgress?.((i + 1) / total)
    }
    return encoder.finish()
  }

  const recordGif = async ({ onProgress, signal }: RecordOptions) => {
    const fps = Math.min(props.fps, GIF_MAX_FPS)
    const total = fps === props.fps ? props.totalFrames : Math.round(props.duration * fps)
    if (fps < props.fps) {
      console.info(`[canvascraft] GIFs play at most ${GIF_MAX_FPS} fps, so this one is recorded at ${fps}`)
    }

    const { width, height } = canvas
    const reader = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!
    const pixels = () => {
      reader.clearRect(0, 0, width, height)
      reader.drawImage(canvas, 0, 0)
      return reader.getImageData(0, 0, width, height).data
    }

    const pass = async (step: (data: Uint8ClampedArray) => void, done: number) => {
      for (let i = 0; i < total; i++) {
        signal?.throwIfAborted()
        seekFrame(i, fps)
        render()
        step(pixels())
        onProgress?.((done + i + 1) / (total * 2))
        await new Promise((resolve) => setTimeout(resolve))
      }
    }

    const histogram = createHistogram()
    await pass((data) => histogram.add(data, 16), 0)

    const { colors, map } = histogram.palette()
    const writer = createGifWriter(width, height, colors, { delay: 1 / fps, loop: state.settings.loop !== false })
    await pass((data) => writer.addFrame(map(data)), total)
    return writer.finish()
  }

  const record = (options: RecordOptions = {}) => {
    const { encoding, encodingQuality, exportPixelRatio, recordFormat } = options
    return withOverrides({ encoding, encodingQuality, exportPixelRatio, recordFormat }, () => recordCurrent(options))
  }

  const recordCurrent = async (options: RecordOptions) => {
    if (!Number.isFinite(props.totalFrames)) throw new Error("[canvascraft] record() needs a `duration`")
    if (props.recording) throw new Error("[canvascraft] Already recording")
    if (state.settings.audio === "microphone") {
      throw new Error("[canvascraft] record() can't use the microphone: recordings aren't made in real time")
    }

    const format = state.settings.recordFormat ?? "zip"
    const sidecar = paramsFile()
    const wasPlaying = props.playing
    const savedTime = props.time

    pause()
    props.recording = true
    props.exporting = true
    resize()
    setTime(0)
    state.hooks.begin?.(props)

    let file: Blob
    try {
      file = format === "gif" ? await recordGif(options) : await recordZip(options, sidecar)
    } finally {
      state.hooks.end?.(props)
      props.recording = false
      props.exporting = false
      resize()
      setTime(savedTime)
      props.deltaTime = 0
      render()
      if (wasPlaying) play()
    }

    if (options.download !== false) {
      const name = filename()
      downloadBlob(file, `${name}.${format}`)
      if (format === "gif" && sidecar) downloadBlob(sidecar, `${name}.json`)
    }
    return file
  }

  return { exportFrame, record }
}

const GIF_MAX_FPS = 50

interface Encoder {
  add: (name: string, frame: Blob) => Promise<void>
  finish: () => Promise<Blob>
}

const createZipEncoder = (): Encoder => {
  const parts: Blob[] = []
  let error: Error | null = null
  const zip = new Zip((err, chunk) => {
    if (err) error = err
    else parts.push(new Blob([chunk]))
  })

  return {
    add: async (name, frame) => {
      const file = new ZipPassThrough(name)
      zip.add(file)
      file.push(new Uint8Array(await frame.arrayBuffer()), true)
    },
    finish: () => {
      zip.end()
      if (error) return Promise.reject(error)
      return Promise.resolve(new Blob(parts, { type: "application/zip" }))
    },
  }
}
