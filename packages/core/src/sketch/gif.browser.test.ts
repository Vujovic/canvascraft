import { describe, expect, it } from "vitest"
import { createGifWriter, createHistogram } from "./gif"

const width = 40
const height = 30

const frame = (flip: boolean) => {
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const u = flip ? width - 1 - x : x
      data.set([u * 6, y * 8, (u + y) % 2 ? 255 : 0, 255], i)
    }
  }
  return data
}

const decode = async (blob: Blob) => {
  const decoder = new ImageDecoder({ data: blob.stream(), type: "image/gif" })
  await decoder.tracks.ready
  const frames: { pixels: Uint8ClampedArray; duration: number }[] = []
  for (let i = 0; i < decoder.tracks.selectedTrack!.frameCount; i++) {
    const { image } = await decoder.decode({ frameIndex: i })
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext("2d")!
    context.drawImage(image, 0, 0)
    frames.push({ pixels: context.getImageData(0, 0, width, height).data, duration: image.duration! })
    image.close()
  }
  return frames
}

describe("createGifWriter", () => {
  it("writes a GIF the browser decodes to the palette colours", async () => {
    const frames = [frame(false), frame(true)]
    const histogram = createHistogram()
    for (const data of frames) histogram.add(data)
    const { colors, map } = histogram.palette()

    const writer = createGifWriter(width, height, colors, { delay: 1 / 30 })
    for (const data of frames) writer.addFrame(map(data))
    const decoded = await decode(writer.finish())

    expect(decoded).toHaveLength(2)
    decoded.forEach(({ pixels }, f) => {
      const indices = map(frames[f]!)
      for (let p = 0; p < indices.length; p++) {
        const c = indices[p]! * 3
        expect([pixels[p * 4], pixels[p * 4 + 1], pixels[p * 4 + 2]]).toEqual([colors[c], colors[c + 1], colors[c + 2]])
      }
    })

    expect(decoded.map((f) => f.duration)).toEqual([30_000, 40_000])
  })
})
