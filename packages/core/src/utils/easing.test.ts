import { describe, expect, it } from "vitest"
import * as easing from "./easing"

const all = Object.entries(easing)
const overshoots = new Set(["easeInBack", "easeOutBack", "easeInOutBack"])
const steps = Array.from({ length: 101 }, (_, i) => i / 100)

describe("easing", () => {
  it.each(all)("%s starts at 0 and ends at 1", (_, ease) => {
    expect(ease(0)).toBeCloseTo(0, 10)
    expect(ease(1)).toBeCloseTo(1, 10)
  })

  it.each(all.filter(([name]) => !overshoots.has(name)))("%s rises steadily within 0..1", (_, ease) => {
    for (let i = 1; i < steps.length; i++) {
      const value = ease(steps[i]!)
      expect(value).toBeGreaterThanOrEqual(ease(steps[i - 1]!) - 1e-12)
      expect(value).toBeLessThanOrEqual(1 + 1e-12)
    }
  })

  it.each(all.filter(([name]) => name.startsWith("easeInOut")))("%s is symmetric around the middle", (_, ease) => {
    for (const t of steps) expect(ease(t) + ease(1 - t)).toBeCloseTo(1, 10)
  })

  it.each(all.filter(([name]) => name.startsWith("easeIn") && !name.startsWith("easeInOut")))(
    "%s mirrors its easeOut",
    (name, ease) => {
      const out = easing[name.replace("easeIn", "easeOut") as keyof typeof easing]
      for (const t of steps) expect(out(t)).toBeCloseTo(1 - ease(1 - t), 10)
    },
  )
})
