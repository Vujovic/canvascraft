import type { Mp4Frame, Mp4Video } from "./mp4"

/** Encodes the canvas as H.264, one frame at a time. */
export interface VideoRecorder {
  /** Encodes what's on the canvas now as frame number `frame`. Resolves when the encoder is ready for more. */
  add: (frame: number) => Promise<void>
  /** Waits for the last frames and returns the picture for `writeMp4`. */
  finish: () => Promise<Mp4Video>
  /** Stops encoding and throws the frames away. Does nothing after `finish`. */
  cancel: () => void
}

const BITS_PER_PIXEL = 0.15
const MIN_BITRATE = 1e6
const KEY_FRAME_SECONDS = 2
const MAX_QUEUE = 4
const PROBE_FRAMES = 8
const PROBE_TIMEOUT = 2000

/** H.264 profiles, best first: High, then Constrained Baseline. */
const PROFILES = ["6400", "42e0"]

/** H.264 levels: the most 16 × 16 blocks per frame, blocks per second and bits per second a player must handle. */
const LEVELS = [
  { id: "1f", frame: 3600, second: 108_000, bitrate: 14e6 },
  { id: "28", frame: 8192, second: 245_760, bitrate: 20e6 },
  { id: "2a", frame: 8704, second: 522_240, bitrate: 50e6 },
  { id: "33", frame: 36_864, second: 983_040, bitrate: 240e6 },
  { id: "34", frame: 36_864, second: 2_073_600, bitrate: 240e6 },
  { id: "3e", frame: 139_264, second: 16_711_680, bitrate: 800e6 },
]

const microseconds = (frame: number, fps: number) => Math.round((frame / fps) * 1e6)

const configsFor = (width: number, height: number, fps: number): VideoEncoderConfig[] => {
  const bitrate = Math.max(MIN_BITRATE, Math.round(width * height * fps * BITS_PER_PIXEL))
  const blocks = Math.ceil(width / 16) * Math.ceil(height / 16)
  const level = LEVELS.find((l) => blocks <= l.frame && blocks * fps <= l.second && bitrate <= l.bitrate)
  if (!level) return []
  return PROFILES.map((profile) => ({
    codec: `avc1.${profile}${level.id}`,
    width,
    height,
    bitrate,
    framerate: fps,
    avc: { format: "avc" },
  }))
}

/**
 * Whether the browser really encodes with `config`. Some versions of Safari and Firefox say they do and then never
 * return a frame, or fail, so this encodes a few blank frames and waits for the first one.
 */
const works = async (config: VideoEncoderConfig) => {
  const { supported } = await VideoEncoder.isConfigSupported(config)
  if (!supported) return false

  const canvas = new OffscreenCanvas(config.width, config.height)
  canvas.getContext("2d")!.fillRect(0, 0, config.width, config.height)
  let timer: ReturnType<typeof setTimeout> | undefined
  let encoder: VideoEncoder | undefined
  try {
    return await new Promise<boolean>((resolve) => {
      timer = setTimeout(() => resolve(false), PROBE_TIMEOUT)
      encoder = new VideoEncoder({ output: () => resolve(true), error: () => resolve(false) })
      encoder.configure(config)
      for (let i = 0; i < PROBE_FRAMES; i++) {
        const picture = new VideoFrame(canvas, { timestamp: microseconds(i, config.framerate!) })
        encoder.encode(picture)
        picture.close()
      }
      encoder.flush().catch(() => resolve(false))
    })
  } catch {
    return false
  } finally {
    clearTimeout(timer)
    if (encoder && encoder.state !== "closed") encoder.close()
  }
}

const toBytes = (data: AllowSharedBufferSource) =>
  ArrayBuffer.isView(data)
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice()
    : new Uint8Array(data).slice()

/**
 * Repairs the H.264 setup data some versions of Firefox give, where the first byte of both parameter sets is there
 * twice and other players show a black video. Returns correct data as it is.
 *
 * @example
 * const description = repairSetup(new Uint8Array(metadata.decoderConfig.description))
 */
export function repairSetup(setup: Uint8Array): Uint8Array {
  const view = new DataView(setup.buffer, setup.byteOffset, setup.byteLength)
  const spsEnd = 8 + view.getUint16(6)
  const ppsEnd = spsEnd + 3 + view.getUint16(spsEnd + 1)
  if (setup[8] !== setup[9]) return setup

  const sps = setup.subarray(9, spsEnd)
  const pps = setup.subarray(spsEnd + 4, ppsEnd)
  const size = (set: Uint8Array) => [set.length >> 8, set.length & 255]
  return new Uint8Array([
    ...[1, ...sps.subarray(1, 4), 0xff, 0xe1],
    ...[...size(sps), ...sps],
    ...[1, ...size(pps), ...pps],
    ...setup.subarray(ppsEnd),
  ])
}

/**
 * Creates a `VideoRecorder`, or resolves to `undefined` when the browser can't encode H.264 at this size. Internal:
 * `record()` renders each frame and adds it. H.264 needs an even width and height, so an odd canvas loses its last
 * column or row of pixels.
 *
 * @example
 * const recorder = await createVideoRecorder(canvas, 60)
 * await recorder?.add(0)
 */
export async function createVideoRecorder(canvas: HTMLCanvasElement, fps: number): Promise<VideoRecorder | undefined> {
  if (typeof VideoEncoder === "undefined") return undefined

  const width = canvas.width - (canvas.width % 2)
  const height = canvas.height - (canvas.height % 2)
  if (width === 0 || height === 0) return undefined

  let config: VideoEncoderConfig | undefined
  for (const candidate of configsFor(width, height, fps)) {
    if (await works(candidate)) {
      config = candidate
      break
    }
  }
  if (!config) return undefined

  const frames: Mp4Frame[] = []
  let description: Uint8Array = new Uint8Array()
  let firstTimestamp: number | undefined
  let failure: DOMException | undefined
  let wake = () => {}

  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      const setup = metadata?.decoderConfig?.description
      if (setup) description = repairSetup(toBytes(setup))
      firstTimestamp ??= chunk.timestamp
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      const frame = Math.round(((chunk.timestamp - firstTimestamp) * fps) / 1e6)
      frames.push({ data, frame, key: chunk.type === "key" })
    },
    error: (error) => {
      failure = error
      wake()
    },
  })
  encoder.addEventListener("dequeue", () => wake())
  encoder.configure(config)

  const check = () => {
    if (failure) throw new Error("[canvascraft] The browser stopped encoding the video", { cause: failure })
  }

  const keyFrameInterval = Math.max(1, Math.round(fps * KEY_FRAME_SECONDS))

  return {
    add: async (frame) => {
      check()
      const picture = new VideoFrame(canvas, {
        timestamp: microseconds(frame, fps),
        duration: microseconds(1, fps),
        alpha: "discard",
        visibleRect: { x: 0, y: 0, width, height },
      })
      encoder.encode(picture, { keyFrame: frame % keyFrameInterval === 0 })
      picture.close()
      while (!failure && encoder.encodeQueueSize > MAX_QUEUE) await new Promise<void>((resolve) => (wake = resolve))
      check()
    },
    finish: async () => {
      await encoder.flush().catch((error: unknown) => {
        check()
        throw error
      })
      encoder.close()
      return { width, height, fps, description, frames }
    },
    cancel: () => {
      if (encoder.state !== "closed") encoder.close()
    },
  }
}
