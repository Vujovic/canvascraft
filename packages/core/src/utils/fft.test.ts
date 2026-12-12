import { describe, expect, it } from "vitest"

import { analyseSamples, fft } from "./fft"

const SAMPLE_RATE = 44100
const SIZE = 2048

const sine = (frequency: number, amplitude = 1, size = SIZE) =>
  Float32Array.from({ length: size }, (_, i) => amplitude * Math.sin((2 * Math.PI * frequency * i) / SAMPLE_RATE))

describe("fft", () => {
  it("turns an impulse into a flat spectrum", () => {
    const real = new Float64Array(8)
    const imag = new Float64Array(8)
    real[0] = 1
    fft(real, imag)
    expect(Array.from(real)).toEqual(Array(8).fill(1))
    expect(Array.from(imag, (x) => Math.abs(x))).toEqual(Array(8).fill(0))
  })

  it("puts a cosine of k cycles into bins k and n - k", () => {
    const n = 16
    const real = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 3 * i) / n))
    const imag = new Float64Array(n)
    fft(real, imag)
    const magnitudes = Array.from(real, (re, k) => Math.hypot(re, imag[k]!))
    expect(magnitudes[3]).toBeCloseTo(n / 2)
    expect(magnitudes[n - 3]).toBeCloseTo(n / 2)
    expect(magnitudes.filter((m) => m > 1e-9)).toHaveLength(2)
  })

  it("rejects lengths that aren't a power of two", () => {
    expect(() => fft(new Float64Array(6), new Float64Array(6))).toThrow("power-of-two")
    expect(() => fft(new Float64Array(8), new Float64Array(4))).toThrow("power-of-two")
  })
})

describe("analyseSamples", () => {
  it("gives zeros for silence", () => {
    const { level, bass, mid, treble, spectrum } = analyseSamples(new Float32Array(SIZE), SAMPLE_RATE)
    expect([level, bass, mid, treble]).toEqual([0, 0, 0, 0])
    expect(spectrum.every((x) => x === 0)).toBe(true)
  })

  it("returns half as many spectrum bins as samples", () => {
    expect(analyseSamples(sine(440), SAMPLE_RATE).spectrum).toHaveLength(SIZE / 2)
  })

  it("measures a full-scale sine as level 1, and a half-scale one as 0.5", () => {
    expect(analyseSamples(sine(440), SAMPLE_RATE).level).toBeCloseTo(1, 2)
    expect(analyseSamples(sine(440, 0.5), SAMPLE_RATE).level).toBeCloseTo(0.5, 2)
  })

  it("puts a low tone in the bass and a high one in the treble", () => {
    const low = analyseSamples(sine(100), SAMPLE_RATE)
    const high = analyseSamples(sine(6000), SAMPLE_RATE)
    expect(low.bass).toBeGreaterThan(low.mid)
    expect(low.bass).toBeGreaterThan(low.treble)
    expect(high.treble).toBeGreaterThan(high.bass)
    expect(high.treble).toBeGreaterThan(high.mid)
  })

  it("peaks the spectrum at the tone's bin", () => {
    const bin = 40
    const { spectrum } = analyseSamples(sine((bin * SAMPLE_RATE) / SIZE, 0.001), SAMPLE_RATE)
    expect(spectrum.indexOf(Math.max(...spectrum))).toBe(bin)
  })

  it("keeps every value between 0 and 1", () => {
    const noisy = Float32Array.from({ length: SIZE }, (_, i) => (i % 2 ? 1 : -1))
    const { level, bass, mid, treble, spectrum } = analyseSamples(noisy, SAMPLE_RATE)
    for (const value of [level, bass, mid, treble, ...spectrum]) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(1)
    }
  })

  it("rejects slices that aren't a power of two", () => {
    expect(() => analyseSamples(new Float32Array(1000), SAMPLE_RATE)).toThrow("power-of-two")
  })
})
