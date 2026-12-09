import { describe, expect, it } from "vitest"
import { createGifWriter, createHistogram } from "./gif"

const pixels = (...colors: [number, number, number][]) =>
  new Uint8ClampedArray(colors.flatMap(([r, g, b]) => [r, g, b, 255]))

const toRgb = (colors: Uint8Array) =>
  Array.from({ length: colors.length / 3 }, (_, i) => [...colors.slice(i * 3, i * 3 + 3)])

describe("createHistogram", () => {
  it("keeps exact colours when there are few", () => {
    const histogram = createHistogram()
    histogram.add(pixels([255, 0, 0], [0, 128, 255], [255, 0, 0], [20, 20, 20]))
    const { colors, map } = histogram.palette()

    expect(toRgb(colors).sort()).toEqual(
      [
        [0, 128, 255],
        [20, 20, 20],
        [255, 0, 0],
      ].sort(),
    )
    const indices = map(pixels([255, 0, 0], [20, 20, 20]))
    expect(toRgb(colors)[indices[0]!]).toEqual([255, 0, 0])
    expect(toRgb(colors)[indices[1]!]).toEqual([20, 20, 20])
  })

  it("combines frames and stays within maxColors", () => {
    const histogram = createHistogram()
    for (let frame = 0; frame < 4; frame++) {
      const gradient: [number, number, number][] = []
      for (let i = 0; i < 1024; i++) gradient.push([i % 256, (i * 7 + frame * 50) % 256, (i * 13) % 256])
      histogram.add(pixels(...gradient))
    }
    expect(histogram.palette().colors.length).toBeLessThanOrEqual(256 * 3)
    expect(histogram.palette(16).colors.length).toBe(16 * 3)
  })

  it("maps unseen colours to the nearest one", () => {
    const histogram = createHistogram()
    histogram.add(pixels([0, 0, 0], [255, 255, 255]))
    const { colors, map } = histogram.palette()
    const [dark, light] = map(pixels([40, 30, 50], [200, 230, 210]))
    expect(toRgb(colors)[dark!]).toEqual([0, 0, 0])
    expect(toRgb(colors)[light!]).toEqual([255, 255, 255])
  })

  it("samples every step-th pixel", () => {
    const histogram = createHistogram()
    histogram.add(pixels([255, 0, 0], [0, 255, 0], [255, 0, 0], [0, 255, 0]), 2)
    expect(toRgb(histogram.palette().colors)).toEqual([[255, 0, 0]])
  })
})

describe("createGifWriter", () => {
  const text = (bytes: Uint8Array) => String.fromCharCode(...bytes)
  const write = async (loop?: boolean) => {
    const writer = createGifWriter(2, 2, new Uint8Array([0, 0, 0, 255, 255, 255, 255, 0, 0]), { delay: 0.1, loop })
    writer.addFrame(new Uint8Array([0, 1, 2, 1]))
    return new Uint8Array(await writer.finish().arrayBuffer())
  }

  it("writes the header, a padded colour table and the trailer", async () => {
    const bytes = await write()
    expect(text(bytes.subarray(0, 6))).toBe("GIF89a")
    expect([...bytes.subarray(6, 10)]).toEqual([2, 0, 2, 0])
    expect(bytes[10]! & 0x07).toBe(1) // 3 colours padded to 4
    expect(bytes.at(-1)).toBe(0x3b)
  })

  it("loops unless loop is false", async () => {
    expect(text(await write())).toContain("NETSCAPE2.0")
    expect(text(await write(false))).not.toContain("NETSCAPE2.0")
  })

  it("rejects frames of the wrong size", () => {
    const writer = createGifWriter(2, 2, new Uint8Array(6), { delay: 0.1 })
    expect(() => writer.addFrame(new Uint8Array(3))).toThrow("[canvascraft]")
  })
})
