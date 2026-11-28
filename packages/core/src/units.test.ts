import { describe, expect, it } from "vitest"
import { convert } from "./units"

describe("convert", () => {
  it("converts physical units through inches", () => {
    expect(convert(2.54, "cm", "in")).toBeCloseTo(1)
    expect(convert(1, "in", "mm")).toBeCloseTo(25.4)
  })

  it("uses pixelsPerInch for px", () => {
    expect(convert(1, "in", "px", 300)).toBe(300)
    expect(convert(21, "cm", "px", 300)).toBeCloseTo(2480.3, 1)
  })
})
