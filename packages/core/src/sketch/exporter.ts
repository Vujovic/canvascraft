import { Zip, ZipPassThrough } from "fflate"

import { canvasToBlob, downloadBlob, extensionFor, timestamp } from "./export"

import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType, RecordOptions } from "./types"

/** Saves single frames and records whole animations. */
export interface Exporter {
  /** Renders one frame at export size and returns it as an image. Downloads it unless `download` is `false`. */
  exportFrame: (options?: { download?: boolean }) => Promise<Blob>
  /** Renders every frame of the animation and returns them zipped. Downloads it unless `download` is `false`. */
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

  const record = async ({ download = true, onProgress, signal }: RecordOptions = {}) => {
    if (!Number.isFinite(props.totalFrames)) throw new Error("[canvascraft] record() needs a `duration`")
    if (props.recording) throw new Error("[canvascraft] Already recording")

    const encoding = state.settings.encoding ?? "image/png"
    const ext = extensionFor(encoding)
    const total = props.totalFrames
    const digits = String(total - 1).length
    const encoder = createZipEncoder()
    const sidecar = paramsFile()
    if (sidecar) await encoder.add("params.json", sidecar)

    const wasPlaying = props.playing
    const savedTime = props.time

    pause()
    props.recording = true
    props.exporting = true
    resize()
    setTime(0)
    state.hooks.begin?.(props)

    try {
      for (let i = 0; i < total; i++) {
        signal?.throwIfAborted()

        setTime(i / props.fps)
        props.deltaTime = i === 0 ? 0 : 1 / props.fps
        render()

        const blob = await canvasToBlob(canvas, encoding, state.settings.encodingQuality)
        await encoder.add(`${String(i).padStart(digits, "0")}.${ext}`, blob)
        onProgress?.((i + 1) / total)
      }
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

    const zip = await encoder.finish()
    if (download) downloadBlob(zip, `${filename()}.zip`)
    return zip
  }

  return { exportFrame, record }
}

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
