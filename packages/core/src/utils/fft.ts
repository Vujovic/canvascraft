/**
 * How loud a slice of audio is, overall and per frequency band. Every value goes from 0 (silent) to 1.
 *
 * @example
 * const { bass, treble } = analyseSamples(samples, 44100)
 * const radius = 50 + bass * 200
 */
export interface AudioAnalysis {
  /** Overall loudness, from the samples' RMS. A full-scale sine wave gives `1`; most music sits around `0.2` to `0.5`. */
  level: number
  /** Average loudness from 20 to 250 Hz: kick drums and bass lines. */
  bass: number
  /** Average loudness from 250 to 2,000 Hz: voices and most instruments. */
  mid: number
  /** Average loudness from 2,000 to 16,000 Hz: hi-hats, cymbals and air. */
  treble: number
  /** Loudness per frequency bin, low to high, half as many bins as samples. Bin `k` is at `k * sampleRate / samples.length` Hz. */
  spectrum: Float32Array
}

/** The frequency range of each band in `AudioAnalysis`, in Hz. */
export const audioBands = {
  bass: [20, 250],
  mid: [250, 2000],
  treble: [2000, 16000],
} as const

const MIN_DECIBELS = -100
const MAX_DECIBELS = -30

const windows = new Map<number, Float64Array>()

const blackman = (size: number) => {
  let window = windows.get(size)
  if (window) return window
  window = new Float64Array(size)
  for (let i = 0; i < size; i++) {
    const x = (2 * Math.PI * i) / size
    window[i] = 0.42 - 0.5 * Math.cos(x) + 0.08 * Math.cos(2 * x)
  }
  windows.set(size, window)
  return window
}

const isPowerOfTwo = (n: number) => n > 0 && (n & (n - 1)) === 0

/**
 * Fast Fourier transform, in place. `real` and `imag` hold the signal and are replaced by its frequencies. Both must
 * have the same length, a power of two.
 *
 * @example
 * const real = Float64Array.from(samples)
 * const imag = new Float64Array(real.length)
 * fft(real, imag)
 * const magnitude = Math.hypot(real[3]!, imag[3]!)
 */
export function fft(real: Float64Array, imag: Float64Array): void {
  const n = real.length
  if (!isPowerOfTwo(n) || imag.length !== n)
    throw new Error("[canvascraft] fft() needs two arrays of the same power-of-two length")

  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const re = real[i]!
      const im = imag[i]!
      real[i] = real[j]!
      imag[i] = imag[j]!
      real[j] = re
      imag[j] = im
    }
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1
    const step = (-2 * Math.PI) / size
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const cos = Math.cos(step * k)
        const sin = Math.sin(step * k)
        const a = start + k
        const b = a + half
        const re = real[b]! * cos - imag[b]! * sin
        const im = real[b]! * sin + imag[b]! * cos
        real[b] = real[a]! - re
        imag[b] = imag[a]! - im
        real[a] = real[a]! + re
        imag[a] = imag[a]! + im
      }
    }
  }
}

/**
 * Measures a slice of audio samples (-1 to 1, like an `AudioBuffer` channel). The slice length must be a power of two;
 * 2048 samples is about 46 ms at 44.1 kHz. The spectrum uses the same scale as the browser's `AnalyserNode`:
 * -100 dB maps to 0 and -30 dB to 1.
 *
 * @example
 * const channel = buffer.getChannelData(0)
 * const start = Math.floor(time * buffer.sampleRate)
 * const { level, bass } = analyseSamples(channel.subarray(start, start + 2048), buffer.sampleRate)
 */
export function analyseSamples(samples: ArrayLike<number>, sampleRate: number): AudioAnalysis {
  const size = samples.length
  if (!isPowerOfTwo(size) || size < 2)
    throw new Error("[canvascraft] analyseSamples() needs a power-of-two number of samples, like 2048")

  const window = blackman(size)
  const real = new Float64Array(size)
  const imag = new Float64Array(size)
  let squares = 0
  for (let i = 0; i < size; i++) {
    const sample = samples[i]!
    squares += sample * sample
    real[i] = sample * window[i]!
  }
  fft(real, imag)

  const spectrum = new Float32Array(size / 2)
  for (let k = 0; k < spectrum.length; k++) {
    const magnitude = Math.hypot(real[k]!, imag[k]!) / size
    const decibels = 20 * Math.log10(magnitude || Number.MIN_VALUE)
    spectrum[k] = Math.min(1, Math.max(0, (decibels - MIN_DECIBELS) / (MAX_DECIBELS - MIN_DECIBELS)))
  }

  const band = ([low, high]: readonly [number, number]) => {
    const binWidth = sampleRate / size
    const from = Math.max(1, Math.ceil(low / binWidth))
    const to = Math.min(spectrum.length - 1, Math.floor(high / binWidth))
    if (to < from) return 0
    let sum = 0
    for (let k = from; k <= to; k++) sum += spectrum[k]!
    return sum / (to - from + 1)
  }

  return {
    level: Math.min(1, Math.sqrt(squares / size) * Math.SQRT2),
    bass: band(audioBands.bass),
    mid: band(audioBands.mid),
    treble: band(audioBands.treble),
    spectrum,
  }
}
