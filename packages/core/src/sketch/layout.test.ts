import { describe, expect, it } from "vitest"
import { computeLayout } from "./layout"

describe("computeLayout", () => {
  it("exports A4 at 300 ppi at full resolution", () => {
    const l = computeLayout({ dimensions: "A4", units: "cm", pixelsPerInch: 300 }, 800, 600, 2, true)
    expect([l.canvasWidth, l.canvasHeight]).toEqual([2480, 3508])
    expect(l.width).toBeCloseTo(21)
    expect(l.height).toBeCloseTo(29.7)
  })

  it("shrinks to fit the parent but never enlarges", () => {
    const big = computeLayout({ dimensions: [2000, 1000] }, 1080, 1080, 1)
    expect(big.styleWidth).toBe(1000)
    const small = computeLayout({ dimensions: [200, 100] }, 1080, 1080, 1)
    expect(small.styleWidth).toBe(200)
  })

  it("swaps for landscape and adds bleed", () => {
    const l = computeLayout({ dimensions: "A4", units: "mm", orientation: "landscape", bleed: 3 }, 800, 600, 1)
    expect([l.trimWidth, l.trimHeight]).toEqual([297, 210])
    expect([l.width, l.height]).toEqual([303, 216])
  })

  it("fills the parent without dimensions", () => {
    const l = computeLayout({}, 640, 480, 2)
    expect([l.width, l.canvasWidth, l.scaleX]).toEqual([640, 1280, 2])
  })
})
