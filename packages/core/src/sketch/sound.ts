import type { Mp4Audio } from "./mp4"

type Codec = Mp4Audio["codec"]

const RATE = 48000
const BITRATE = 192_000
const SLICE = RATE
const MAX_QUEUE = 8
const TIMEOUT = 2000

const CONFIGS: Record<Codec, { codec: string; packetLength: number }> = {
  aac: { codec: "mp4a.40.2", packetLength: 1024 },
  opus: { codec: "opus", packetLength: 960 },
}

/** Silence before AAC sound, because Safari drops the first 1024 samples it's given. `skip` leaves it out again. */
const AAC_LEAD = 1024
/** Silence after the sound, so the last packets hold all of it. */
const TAIL = 4096
const PULSE = 4096
/** The delay of the Opus encoder every browser uses, for browsers that don't say. */
const OPUS_DELAY = 312

const configFor = (codec: Codec, channels: number): AudioEncoderConfig => ({
  codec: CONFIGS[codec].codec,
  sampleRate: RATE,
  numberOfChannels: channels,
  bitrate: BITRATE,
})

/** The setup data for AAC-LC at 48 kHz. Written here because some versions of Safari give a broken one. */
const aacSetup = (channels: number) => new Uint8Array([0x11, 0x80 | (channels << 3)])

const opusSetup = (channels: number) => {
  const setup = new Uint8Array(19)
  const view = new DataView(setup.buffer)
  setup.set([..."OpusHead"].map((char) => char.charCodeAt(0)))
  setup.set([1, channels], 8)
  view.setUint16(10, OPUS_DELAY, true)
  view.setUint32(12, RATE, true)
  return setup
}

const encode = async (codec: Codec, channels: Float32Array[]) => {
  const chunks: EncodedAudioChunk[] = []
  let setup: Uint8Array | undefined
  let fail: (error: unknown) => void
  const failed = new Promise<never>((_, reject) => (fail = reject))
  failed.catch(() => {})

  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      chunks.push(chunk)
      const description = metadata?.decoderConfig?.description
      if (description && !setup) {
        setup = ArrayBuffer.isView(description)
          ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength).slice()
          : new Uint8Array(description).slice()
      }
    },
    error: (error) => fail(error),
  })

  try {
    encoder.configure(configFor(codec, channels.length))
    const length = channels[0]!.length
    for (let from = 0; from < length; from += SLICE) {
      const numberOfFrames = Math.min(SLICE, length - from)
      const data = new Float32Array(numberOfFrames * channels.length)
      channels.forEach((samples, i) => data.set(samples.subarray(from, from + numberOfFrames), i * numberOfFrames))
      const slice = new AudioData({
        format: "f32-planar",
        sampleRate: RATE,
        numberOfFrames,
        numberOfChannels: channels.length,
        timestamp: Math.round((from / RATE) * 1e6),
        data,
      })
      encoder.encode(slice)
      slice.close()
      while (encoder.encodeQueueSize > MAX_QUEUE) {
        const dequeued = new Promise((resolve) => encoder.addEventListener("dequeue", resolve, { once: true }))
        await Promise.race([dequeued, failed])
      }
    }
    await Promise.race([encoder.flush(), failed])
  } finally {
    if (encoder.state !== "closed") encoder.close()
  }
  return { chunks, setup }
}

const loudestSample = async (chunks: EncodedAudioChunk[], channels: number) => {
  let loudest = 0
  let position = 0
  let decoded = 0
  let fail: (error: unknown) => void
  const failed = new Promise<never>((_, reject) => (fail = reject))
  failed.catch(() => {})

  const decoder = new AudioDecoder({
    output: (data) => {
      const samples = new Float32Array(data.numberOfFrames)
      data.copyTo(samples, { planeIndex: 0, format: "f32-planar" })
      data.close()
      samples.forEach((sample, i) => {
        if (sample <= loudest) return
        loudest = sample
        position = decoded + i
      })
      decoded += samples.length
    },
    error: (error) => fail(error),
  })
  try {
    decoder.configure({
      codec: CONFIGS.aac.codec,
      sampleRate: RATE,
      numberOfChannels: channels,
      description: aacSetup(channels),
    })
    for (const chunk of chunks) decoder.decode(chunk)
    await Promise.race([decoder.flush(), failed])
  } finally {
    if (decoder.state !== "closed") decoder.close()
  }
  if (loudest === 0) throw new Error("[canvascraft] The encoded sound is silent")
  return position
}

/**
 * Counts the samples of silence the browser's AAC encoder puts before the sound. It differs per browser and system, and
 * none of them say how much it is, so this encodes a single click and looks for it in the result.
 */
const measureAacDelay = async (channels: number) => {
  const click = Array.from({ length: channels }, () => {
    const samples = new Float32Array(PULSE + TAIL)
    samples[PULSE] = 1
    return samples
  })
  const { chunks } = await encode("aac", click)
  return (await loudestSample(chunks, channels)) - PULSE
}

const withTimeout = async <R>(promise: Promise<R>) => {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("[canvascraft] The browser took too long to encode sound")), TIMEOUT)
  })
  try {
    return await Promise.race([promise, timeout])
  } finally {
    clearTimeout(timer)
  }
}

const isSupported = async (codec: Codec, channels: number) => {
  const { supported } = await AudioEncoder.isConfigSupported(configFor(codec, channels))
  return supported === true
}

/** Converts the track to 48 kHz mono or stereo, cut to `duration` seconds, with silence around it. */
const prepare = async (track: AudioBuffer, duration: number, lead: number) => {
  const length = Math.round(Math.min(track.duration, duration) * RATE)
  const channels = Math.min(2, track.numberOfChannels)
  const context = new OfflineAudioContext(channels, lead + length + TAIL, RATE)
  const player = context.createBufferSource()
  player.buffer = track
  player.connect(context.destination)
  player.start(lead / RATE, 0, length / RATE)
  const buffer = await context.startRendering()
  return { length, samples: Array.from({ length: channels }, (_, i) => buffer.getChannelData(i)) }
}

/**
 * Encodes the first `duration` seconds of `track` for `writeMp4`: as AAC, which every player knows, or as Opus in
 * browsers that can't. Resolves to `undefined` when the browser can't encode either. Internal: `record()` uses it for
 * `settings.audio`.
 *
 * @example
 * const sound = await encodeSound(await context.decodeAudioData(file), 10)
 */
export async function encodeSound(track: AudioBuffer, duration: number): Promise<Mp4Audio | undefined> {
  if (typeof AudioEncoder === "undefined") return undefined
  const channels = Math.min(2, track.numberOfChannels)

  const encodeAs = async (codec: Codec, aacDelay = 0): Promise<Mp4Audio> => {
    const lead = codec === "aac" ? AAC_LEAD : 0
    const { length, samples } = await prepare(track, duration, lead)
    const { chunks, setup } = await encode(codec, samples)
    const { packetLength } = CONFIGS[codec]
    const description = codec === "aac" ? aacSetup(channels) : (setup ?? opusSetup(channels))
    const delay = codec === "aac" ? aacDelay : new DataView(description.buffer).getUint16(10, true)
    const skip = lead + delay
    const packets = chunks.slice(0, Math.ceil((skip + length) / packetLength)).map((chunk) => {
      const packet = new Uint8Array(chunk.byteLength)
      chunk.copyTo(packet)
      return packet
    })
    return { codec, sampleRate: RATE, channels, description, packets, packetLength, skip, length }
  }

  if (await isSupported("aac", channels)) {
    const delay = await withTimeout(measureAacDelay(channels)).catch(() => undefined)
    if (delay !== undefined) return encodeAs("aac", delay)
  }
  if (await isSupported("opus", channels)) return encodeAs("opus")
  return undefined
}
