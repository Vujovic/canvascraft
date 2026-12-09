import { Zip, ZipPassThrough } from "fflate"

import { canvasToBlob, downloadBlob, extensionFor, timestamp } from "./export"
import { createGifWriter, createHistogram } from "./gif"

import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType, RecordOptions } from "./types"

/** Saves single frames and records whole animations. */
export interface Exporter {
  /** Renders one frame at export size and returns it as an image. Downloads it unless `download` is `false`. */
  exportFrame: (options?: { download?: boolean }) => Promise<Blob>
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
  const { canvas, props } = state

  const filename = () => {
    const name = state.settings.name ?? "sketch"
    return state.settings.timestamp === false ? name : `${timestamp()} - ${name}`
  }

  // The params and the time of the export, or nothing for sketches without params or with `exportParams: false`.
  const paramsFile = () => {
    if (state.settings.exportParams === false || Object.keys(props.params).length === 0) return undefined
    const json = JSON.stringify({ time: props.time, params: props.params }, null, 2)
    return new Blob([json], { type: "application/json" })
  }

  // Single frame

  const exportFrame = async ({ download = true } = {}) => {
    if (props.recording) throw new Error("[canvascraft] Cannot export while recording")

    const encoding = state.settings.encoding ?? "image/png"

    props.exporting = true
    resize()
    render()
    // toBlob copies the pixels right away, so the canvas can go back to preview size before the blob is ready.
    const pending = canvasToBlob(canvas, encoding, state.settings.encodingQuality)

    props.exporting = false
    resize()
    render()

    const blob = await pending
    if (download) {
      const name = filename()
      downloadBlob(blob, `${name}.${extensionFor(encoding)}`)
      const sidecar = paramsFile()
      if (sidecar) downloadBlob(sidecar, `${name}.json`)
    }
    return blob
  }

  // Recording

  // Renders frame `i` at exactly `i / fps` seconds, so recordings are smooth however slow each frame is.
  const renderFrame = (i: number, fps: number) => {
    setTime(i / fps)
    props.deltaTime = i === 0 ? 0 : 1 / fps
    render()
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
      renderFrame(i, props.fps)
      const blob = await canvasToBlob(canvas, encoding, state.settings.encodingQuality)
      await encoder.add(`${String(i).padStart(digits, "0")}.${ext}`, blob)
      onProgress?.((i + 1) / total)
    }
    return encoder.finish()
  }

  // Two passes over the same frames: the first samples colours for one shared palette, the second encodes.
  const recordGif = async ({ onProgress, signal }: RecordOptions) => {
    const fps = Math.min(props.fps, GIF_MAX_FPS)
    const total = fps === props.fps ? props.totalFrames : Math.round(props.duration * fps)
    if (fps < props.fps) {
      console.info(`[canvascraft] GIFs play at most ${GIF_MAX_FPS} fps, so this one is recorded at ${fps}`)
    }

    // Reading through a 2D canvas works for every context, WebGL included.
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
        renderFrame(i, fps)
        step(pixels())
        onProgress?.((done + i + 1) / (total * 2))
        // Encoding never waits on the browser, so this lets it breathe (and hear Esc) between frames.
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

  const record = async (options: RecordOptions = {}) => {
    if (!Number.isFinite(props.totalFrames)) throw new Error("[canvascraft] record() needs a `duration`")
    if (props.recording) throw new Error("[canvascraft] Already recording")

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
      // A zip holds its params.json; a GIF gets one next to it, like a single frame.
      if (format === "gif" && sidecar) downloadBlob(sidecar, `${name}.json`)
    }
    return file
  }

  return { exportFrame, record }
}

// GIFs only play up to 50 fps: browsers slow down anything faster.
const GIF_MAX_FPS = 50

// Encoders
// An encoder turns recorded frames into one file. Only zip exists today; a video encoder can implement the same shape.

interface Encoder {
  add: (name: string, frame: Blob) => Promise<void>
  finish: () => Promise<Blob>
}

// Streams each frame into the zip as it arrives, so only the zip's own bytes stay in memory.
// Each chunk becomes a small Blob, which the browser may keep on disk instead of in memory.
// Frames are stored, not compressed: PNG, JPEG and WebP are already compressed.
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
