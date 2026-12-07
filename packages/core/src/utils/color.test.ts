import { describe, expect, it } from "vitest"
import * as color from "./color"
import type { Rgba } from "./color"

const expectColor = (actual: Rgba, expected: readonly number[], digits = 3) =>
  expected.forEach((v, i) => expect(actual[i]).toBeCloseTo(v, digits))

describe("color", () => {
  it("parses hex, functions, names and tuples", () => {
    expect(color.parse("#f00")).toEqual([1, 0, 0, 1])
    expectColor(color.parse("#ff000080"), [1, 0, 0, 128 / 255])
    expect(color.parse("rgb(255 0 0 / 50%)")).toEqual([1, 0, 0, 0.5])
    expect(color.parse("rgba(255, 0, 0, 0.5)")).toEqual([1, 0, 0, 0.5])
    expectColor(color.parse("hsl(120 100% 50%)"), [0, 1, 0, 1])
    expectColor(color.parse("hsl(120, 100%, 25%)"), [0, 0.5, 0, 1])
    expectColor(color.parse("oklch(62.8% 0.2577 29.23)"), [1, 0, 0, 1], 2)
    expect(color.toHex("Tomato")).toBe("#ff6347")
    expect(color.parse("transparent")).toEqual([0, 0, 0, 0])
    expect(color.parse([0.2, 0.4, 0.6])).toEqual([0.2, 0.4, 0.6, 1])
  })

  it("throws on colors it can't read", () => {
    expect(() => color.parse("nope")).toThrow(/Can't read/)
    expect(() => color.parse("rgb(1, 2)")).toThrow(/Can't read/)
  })

  it("writes hex and CSS strings", () => {
    expect(color.toHex([1, 0.5, 0, 1])).toBe("#ff8000")
    expect(color.toHex([1, 0, 0, 0.5])).toBe("#ff000080")
    expect(color.toCss("red")).toBe("#ff0000")
    expect(color.toCss(color.withAlpha("red", 0.25))).toBe("rgba(255, 0, 0, 0.25)")
  })

  it("converts to and from HSL and OKLCH", () => {
    expect(color.toHsl("red")).toEqual({ h: 0, s: 1, l: 0.5, alpha: 1 })
    const red = color.toOklch("red")
    expect(red.l).toBeCloseTo(0.628, 3)
    expect(red.c).toBeCloseTo(0.2577, 3)
    expect(red.h).toBeCloseTo(29.23, 1)
    expect(color.toOklch("white").c).toBeCloseTo(0, 5)
    for (const c of ["#1d3557", "#e63946", "#a8dadc", "#f4a261"]) {
      expectColor(color.fromHsl(color.toHsl(c)), color.parse(c), 6)
      expectColor(color.fromOklch(color.toOklch(c)), color.parse(c), 6)
    }
  })

  it("mixes in OKLab without the dark, grey middle of RGB mixing", () => {
    expect(color.toHex(color.mix("red", "blue", 0))).toBe("#ff0000")
    expect(color.toHex(color.mix("red", "blue", 1))).toBe("#0000ff")
    const lightness = (c: color.ColorInput) => color.toOklch(c).l
    expect(lightness(color.mix("red", "lime"))).toBeGreaterThan(lightness("red"))
    expect(color.toOklch(color.mix("blue", "yellow")).c).toBeGreaterThan(0.05)
  })

  it("builds gradients and palettes from stops", () => {
    const stops = ["black", "red", "white"]
    expect(color.toHex(color.gradient(stops, 0.5))).toBe("#ff0000")
    expect(color.toHex(color.gradient(stops, 1))).toBe("#ffffff")
    expect(color.toHex(color.gradient(["gold"], 0.7))).toBe("#ffd700")
    const palette = color.scale(stops, 5)
    expect(palette.map((c) => color.toHex(c))).toEqual(expect.arrayContaining(["#000000", "#ff0000", "#ffffff"]))
    expect(palette).toHaveLength(5)
  })

  it("adjusts in OKLCH and sets alpha", () => {
    const base = color.toOklch("#457b9d")
    expect(color.toOklch(color.adjust("#457b9d", { l: 0.1 })).l).toBeCloseTo(base.l + 0.1, 2)
    expect(color.toOklch(color.adjust("#457b9d", { h: 180 })).h).toBeCloseTo((base.h + 180) % 360, 0)
    expect(color.withAlpha("navy", 0.3)[3]).toBe(0.3)
  })

  it("blends like the canvas does", () => {
    expect(color.blend("white", "black", 0.5)).toEqual([0.5, 0.5, 0.5, 1])
    expect(color.blend("white", "red")).toEqual([1, 0, 0, 1])
    expect(color.blend("transparent", "transparent")).toEqual([0, 0, 0, 0])
  })

  it("measures luminance and contrast", () => {
    expect(color.luminance("white")).toBeCloseTo(1)
    expect(color.luminance("black")).toBe(0)
    expect(color.contrastRatio("black", "white")).toBeCloseTo(21)
    expect(color.contrastRatio("#777", "white")).toBeCloseTo(4.48, 2)
  })
})
