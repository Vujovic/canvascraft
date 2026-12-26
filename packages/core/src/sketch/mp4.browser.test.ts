import { describe, expect, it } from "vitest"
import { writeMp4 } from "./mp4"

import type { Mp4Audio, Mp4Frame } from "./mp4"

const width = 320
const height = 180
const fps = 25
const colors = ["#ff0000", "#00ff00", "#0000ff", "#ffffff", "#000000"]

const encode = async () => {
  const canvas = new OffscreenCanvas(width, height)
  const context = canvas.getContext("2d")!
  const frames: Mp4Frame[] = []
  let description = new Uint8Array()
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      const setup = metadata?.decoderConfig?.description
      if (setup) description = new Uint8Array(setup as ArrayBuffer)
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      frames.push({ data, frame: Math.round((chunk.timestamp * fps) / 1e6), key: chunk.type === "key" })
    },
    error: (error) => {
      throw error
    },
  })
  encoder.configure({ codec: "avc1.42001f", width, height, bitrate: 2e6, framerate: fps })
  colors.forEach((color, i) => {
    context.fillStyle = color
    context.fillRect(0, 0, width, height)
    const picture = new VideoFrame(canvas, { timestamp: (i / fps) * 1e6 })
    encoder.encode(picture)
    picture.close()
  })
  await encoder.flush()
  encoder.close()
  return { width, height, fps, description, frames }
}

const encodeBeep = async (from: number, to: number): Promise<Mp4Audio> => {
  const sampleRate = 48000
  const length = (colors.length / fps) * sampleRate
  const packets: Uint8Array[] = []
  let description = new Uint8Array()
  const encoder = new AudioEncoder({
    output: (chunk, metadata) => {
      const setup = metadata?.decoderConfig?.description
      if (setup) description = new Uint8Array(setup as ArrayBuffer)
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      packets.push(data)
    },
    error: (error) => {
      throw error
    },
  })
  encoder.configure({ codec: "opus", sampleRate, numberOfChannels: 1, bitrate: 128000 })
  const data = Float32Array.from({ length }, (_, i) =>
    i >= from * sampleRate && i < to * sampleRate ? Math.sin(i / 8) : 0,
  )
  const sound = new AudioData({
    format: "f32-planar",
    sampleRate,
    numberOfFrames: length,
    numberOfChannels: 1,
    timestamp: 0,
    data,
  })
  encoder.encode(sound)
  sound.close()
  await encoder.flush()
  encoder.close()
  const skip = new DataView(description.buffer).getUint16(10, true)
  return { codec: "opus", sampleRate, channels: 1, description, packets, packetLength: 960, skip, length }
}

const load = async (file: Blob) => {
  const video = document.createElement("video")
  video.src = URL.createObjectURL(file)
  await new Promise((resolve, reject) => {
    video.onloadeddata = resolve
    video.onerror = () => reject(new Error(video.error?.message))
  })
  return video
}

const colorAt = async (video: HTMLVideoElement, time: number) => {
  await new Promise((resolve) => {
    video.requestVideoFrameCallback(resolve)
    video.currentTime = time
  })
  const context = new OffscreenCanvas(1, 1).getContext("2d")!
  context.drawImage(video, 0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return [r!, g!, b!].map((channel) => (channel > 127 ? "ff" : "00")).join("")
}

describe("writeMp4 in a browser", () => {
  it("writes a video that plays every frame at its own time", async () => {
    const video = await load(writeMp4(await encode()))

    expect([video.videoWidth, video.videoHeight]).toEqual([width, height])
    expect(video.duration).toBeCloseTo(colors.length / fps)
    for (const [i, color] of colors.entries()) {
      expect(`#${await colorAt(video, (i + 0.5) / fps)}`).toBe(color)
    }
  })
  it("writes sound that starts and stops on time", async () => {
    const file = writeMp4(await encode(), await encodeBeep(0.05, 0.15))
    const video = await load(file)
    expect(video.duration).toBeCloseTo(colors.length / fps)

    const sound = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await file.arrayBuffer())
    const samples = sound.getChannelData(0)
    const loud = Array.from(samples.keys()).filter((i) => Math.abs(samples[i]!) > 0.2)
    expect(Math.abs(loud[0]! / 48000 - 0.05)).toBeLessThan(0.01)
    expect(Math.abs(loud.at(-1)! / 48000 - 0.15)).toBeLessThan(0.01)
  })
})
