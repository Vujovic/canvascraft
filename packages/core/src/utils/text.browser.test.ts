import { expect, it } from "vitest"

import { bounds } from "./geometry"
import { textToPoints } from "./text"

const font = "bold 100px sans-serif"

it("fills the text with points on an even grid", () => {
  const points = textToPoints("I", { font, spacing: 5 })
  expect(points.length).toBeGreaterThan(20)
  for (const [x, y] of points) {
    expect((x / 5 - 0.5) % 1).toBeCloseTo(0)
    expect((y / 5 - 0.5) % 1).toBeCloseTo(0)
  }
})

it("matches what fillText draws", () => {
  const canvas = new OffscreenCanvas(600, 400)
  const context = canvas.getContext("2d")!
  context.font = font
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.fillText("Hi", 300, 200)
  const { data } = context.getImageData(0, 0, 600, 400)
  const filled: string[] = []
  for (let i = 0; i < 600 * 400; i++)
    if (data[i * 4 + 3]! >= 128) filled.push(`${(i % 600) + 0.5},${Math.floor(i / 600) + 0.5}`)

  const points = textToPoints("Hi", { font, x: 300, y: 200, align: "center", baseline: "middle", spacing: 1 })
  expect(points.map(([x, y]) => `${x},${y}`).sort()).toEqual(filled.sort())
})

it("gives more points for a smaller spacing, in about the same area", () => {
  const coarse = textToPoints("O", { font, spacing: 4 }).length
  const fine = textToPoints("O", { font, spacing: 2 }).length
  expect(fine / coarse).toBeGreaterThan(3.5)
  expect(fine / coarse).toBeLessThan(4.5)
})

it("works in tiny units", () => {
  const points = textToPoints("H", { font: "bold 4px sans-serif", spacing: 0.05 })
  expect(points.length).toBeGreaterThan(100)
  const [[minX], [maxX]] = bounds(points)
  expect(maxX - minX).toBeLessThan(4)
})

it("returns nothing for empty text and rejects a bad spacing", () => {
  expect(textToPoints("", { font })).toEqual([])
  expect(() => textToPoints("a", { font, spacing: 0 })).toThrow(/spacing above 0/)
})
