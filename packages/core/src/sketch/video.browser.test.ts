import { afterEach, describe, expect, it, vi } from "vitest"
import { writeMp4 } from "./mp4"
import { createVideoRecorder, repairSetup } from "./video"

const fps = 30

const createCanvas = (width: number, height: number) => {
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  return canvas
}

const fill = (canvas: HTMLCanvasElement, color: string) => {
  const context = canvas.getContext("2d")!
  context.fillStyle = color
  context.fillRect(0, 0, canvas.width, canvas.height)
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
  return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("createVideoRecorder", () => {
  it("records what's on the canvas, in the right order and colours", async () => {
    const canvas = createCanvas(640, 360)
    const recorder = (await createVideoRecorder(canvas, fps))!
    for (let i = 0; i < 90; i++) {
      fill(canvas, i % 2 ? "rgb(200, 60, 30)" : "rgb(20, 90, 220)")
      await recorder.add(i)
    }
    const picture = await recorder.finish()

    expect(picture.frames.map(({ frame }) => frame).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 90 }, (_, i) => i),
    )
    expect(picture.frames.filter(({ key }) => key).map(({ frame }) => frame)).toEqual([0, 60])

    const video = await load(writeMp4(picture))
    expect(video.duration).toBeCloseTo(3)
    for (const i of [0, 1, 44, 89]) {
      const color = await colorAt(video, (i + 0.5) / fps)
      const expected = i % 2 ? [200, 60, 30] : [20, 90, 220]
      color.forEach((channel, c) => expect(Math.abs(channel - expected[c]!)).toBeLessThan(8))
    }
  })

  it("records WebGL canvases", async () => {
    const canvas = createCanvas(320, 180)
    const gl = canvas.getContext("webgl2")!
    const recorder = (await createVideoRecorder(canvas, fps))!
    for (let i = 0; i < 3; i++) {
      gl.clearColor(1, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      await recorder.add(i)
      await new Promise(requestAnimationFrame)
    }
    const [r, g, b] = await colorAt(await load(writeMp4(await recorder.finish())), 2.5 / fps)
    expect(r).toBeGreaterThan(245)
    expect(Math.max(g!, b!)).toBeLessThan(10)
  })

  it("crops odd sizes to even ones", async () => {
    const canvas = createCanvas(321, 181)
    fill(canvas, "white")
    const recorder = (await createVideoRecorder(canvas, fps))!
    await recorder.add(0)
    const video = await load(writeMp4(await recorder.finish()))
    expect([video.videoWidth, video.videoHeight]).toEqual([320, 180])
  })

  it("falls back to a simpler profile when the best one never returns a frame", async () => {
    const codecs: string[] = []
    class StallingEncoder extends VideoEncoder {
      stalled = false
      override configure(config: VideoEncoderConfig) {
        codecs.push(config.codec)
        this.stalled = config.codec.startsWith("avc1.64")
        super.configure(config)
      }
      override encode(frame: VideoFrame, options?: VideoEncoderEncodeOptions) {
        if (!this.stalled) super.encode(frame, options)
      }
      override flush() {
        return this.stalled ? new Promise<void>(() => {}) : super.flush()
      }
    }
    vi.stubGlobal("VideoEncoder", StallingEncoder)

    const recorder = await createVideoRecorder(createCanvas(320, 180), fps)
    recorder?.cancel()
    expect(codecs.map((codec) => codec.slice(0, 9))).toEqual(["avc1.6400", "avc1.42e0", "avc1.42e0"])
  })

  it("resolves to undefined when the browser can't encode", async () => {
    const canvas = createCanvas(320, 180)
    vi.spyOn(VideoEncoder, "isConfigSupported").mockResolvedValue({ supported: false })
    expect(await createVideoRecorder(canvas, fps)).toBeUndefined()

    vi.stubGlobal("VideoEncoder", undefined)
    expect(await createVideoRecorder(canvas, fps)).toBeUndefined()
  })
})

describe("repairSetup", () => {
  const sps = [0x67, 0x64, 0x00, 0x1f, 0xac]
  const pps = [0x68, 0xce, 0x3c]
  const correct = new Uint8Array([1, 0x64, 0x00, 0x1f, 0xff, 0xe1, 0, 5, ...sps, 1, 0, 3, ...pps])

  it("removes the byte Firefox repeats", () => {
    const broken = new Uint8Array([1, 0x67, 0x64, 0x00, 0x03, 0x01, 0, 6, 0x67, ...sps, 1, 0, 4, 0x68, ...pps])
    expect(repairSetup(broken)).toEqual(correct)
  })

  it("leaves correct data alone", () => {
    expect(repairSetup(correct)).toEqual(correct)
  })
})
