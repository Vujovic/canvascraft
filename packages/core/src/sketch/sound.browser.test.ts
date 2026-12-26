import { afterEach, describe, expect, it, vi } from "vitest"

import { encodeSound } from "./sound"

const RATE = 48000
const DELAY = 2112
const PACKET = 1024

const createTrack = (seconds: number, channels = 1, sampleRate = 44100) => {
  const track = new AudioBuffer({ length: seconds * sampleRate, numberOfChannels: channels, sampleRate })
  for (let channel = 0; channel < channels; channel++) {
    track.getChannelData(channel).forEach((_, i, samples) => (samples[i] = Math.sin(i / 10) / 2))
  }
  return track
}

const createChunk = (data: Float32Array<ArrayBuffer>) =>
  new EncodedAudioChunk({ type: "key", timestamp: 0, data: data.buffer })

/** Keeps the samples as they are, but starts late and drops the first 1024, like Safari's AAC encoder. */
class LateEncoder extends EventTarget {
  static isConfigSupported = ({ codec }: AudioEncoderConfig) => Promise.resolve({ supported: codec !== "opus" })
  state = "configured"
  encodeQueueSize = 0
  samples: number[] = []
  output: (chunk: EncodedAudioChunk) => void
  constructor({ output }: AudioEncoderInit) {
    super()
    this.output = output
  }
  configure() {}
  encode(data: AudioData) {
    const samples = new Float32Array(data.numberOfFrames)
    data.copyTo(samples, { planeIndex: 0, format: "f32-planar" })
    this.samples.push(...samples)
  }
  flush() {
    const late = new Float32Array(DELAY + this.samples.length)
    late.set(this.samples.fill(0, 0, 1024), DELAY)
    for (let i = 0; i < late.length; i += PACKET) this.output(createChunk(late.slice(i, i + PACKET)))
    return Promise.resolve()
  }
  close() {
    this.state = "closed"
  }
}

class PlainDecoder {
  state = "configured"
  output: (data: AudioData) => void
  constructor({ output }: AudioDecoderInit) {
    this.output = output
  }
  configure() {}
  decode(chunk: EncodedAudioChunk) {
    const data = new Float32Array(chunk.byteLength / 4)
    chunk.copyTo(data)
    this.output(
      new AudioData({
        format: "f32-planar",
        sampleRate: RATE,
        numberOfFrames: data.length,
        numberOfChannels: 1,
        timestamp: 0,
        data,
      }),
    )
  }
  flush() {
    return Promise.resolve()
  }
  close() {
    this.state = "closed"
  }
}

afterEach(() => vi.unstubAllGlobals())

describe("encodeSound", () => {
  it("measures how late AAC starts and skips exactly that", async () => {
    vi.stubGlobal("AudioEncoder", LateEncoder)
    vi.stubGlobal("AudioDecoder", PlainDecoder)
    const sound = (await encodeSound(createTrack(1), 0.5))!

    expect(sound).toMatchObject({ codec: "aac", sampleRate: RATE, channels: 1, packetLength: PACKET, length: RATE / 2 })
    expect(sound.skip).toBe(DELAY + 1024)
    expect(sound.packets).toHaveLength(Math.ceil((sound.skip + sound.length) / PACKET))

    const samples = sound.packets.flatMap((packet) => [...new Float32Array(packet.buffer as ArrayBuffer)])
    for (const time of [0.001, 0.25, 0.49]) {
      expect(samples[sound.skip + time * RATE]).toBeCloseTo(Math.sin((time * 44100) / 10) / 2, 2)
    }
  })

  it("uses Opus when AAC doesn't work", async () => {
    vi.spyOn(AudioEncoder, "isConfigSupported").mockImplementation((config) =>
      Promise.resolve({ config, supported: config.codec === "opus" }),
    )
    const sound = (await encodeSound(createTrack(1, 2), 10))!
    expect(sound).toMatchObject({ codec: "opus", sampleRate: RATE, channels: 2, length: RATE })
    expect(sound.skip).toBeGreaterThan(0)
    vi.restoreAllMocks()
  })

  it("resolves to undefined when the browser can't encode sound", async () => {
    vi.stubGlobal("AudioEncoder", undefined)
    expect(await encodeSound(createTrack(1), 1)).toBeUndefined()
  })
})
