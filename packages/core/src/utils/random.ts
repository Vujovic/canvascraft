import { createNoise } from "./noise"

import type { FbmOptions } from "./noise"

function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function hashSeed(seed: string | number): number {
  const s = String(seed)
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * A seeded random generator from `createRandom`. The same seed always gives the same sequence,
 * so the same seed gives the same piece. Every method can be passed around on its own: `points.map(random.value)`.
 * The noise methods are seeded too, and calls to the other methods don't change them.
 */
export interface Random {
  /** The seed this generator was created with. */
  readonly seed: string | number

  /** A number in `[0, 1)`, like `Math.random()`. */
  value: () => number
  /** A number in `[min, max)`, or `[0, min)` with one argument. */
  range: (min: number, max?: number) => number
  /** A whole number in `[min, max)`, or `[0, min)` with one argument: `rangeFloor(6)` is 0 to 5. */
  rangeFloor: (min: number, max?: number) => number
  /** A normally distributed number around `mean`, mostly within ±3 `std`. */
  gaussian: (mean?: number, std?: number) => number

  /** `true` or `false`, equally likely. */
  boolean: () => boolean
  /** `true` with the given probability, 0.5 by default: `chance(0.1)` is true 10% of the time. */
  chance: (probability?: number) => boolean
  /** `1` or `-1`, equally likely. */
  sign: () => 1 | -1
  /** A random item from `items`. Throws on an empty array. */
  pick: <T>(items: readonly T[]) => T
  /** A shuffled copy of `items`. The original is left unchanged. */
  shuffle: <T>(items: readonly T[]) => T[]
  /** A random index into `weights`, more likely for larger weights: `weighted([1, 3])` is 1 three times as often. */
  weighted: (weights: readonly number[]) => number
  /** A random item, with one weight per item: `pickWeighted(palette, [5, 2, 1])`. */
  pickWeighted: <T>(items: readonly T[], weights: readonly number[]) => T

  /** A uniform point inside a circle of `radius` around the origin. */
  insideCircle: (radius?: number) => [x: number, y: number]
  /** A uniform point on the edge of a circle of `radius`. */
  onCircle: (radius?: number) => [x: number, y: number]
  /** A uniform point inside a sphere of `radius`. */
  insideSphere: (radius?: number) => [x: number, y: number, z: number]
  /** A uniform point on the surface of a sphere of `radius`. */
  onSphere: (radius?: number) => [x: number, y: number, z: number]

  /** 1D simplex noise in roughly `-amplitude..amplitude`. */
  noise1D: (x: number, frequency?: number, amplitude?: number) => number
  /** 2D simplex noise in roughly `-amplitude..amplitude`. */
  noise2D: (x: number, y: number, frequency?: number, amplitude?: number) => number
  /** 3D simplex noise. Use `z` for time to animate a 2D field. */
  noise3D: (x: number, y: number, z: number, frequency?: number, amplitude?: number) => number
  /** 4D simplex noise. */
  noise4D: (x: number, y: number, z: number, w: number, frequency?: number, amplitude?: number) => number
  /**
   * 2D noise that loops seamlessly as `playhead` goes 0 → 1: `loopNoise(u, v, playhead)`.
   * `radius` sets how much it changes over one loop. `frequency` scales `x` and `y` only.
   */
  loopNoise: (x: number, y: number, playhead: number, radius?: number, frequency?: number, amplitude?: number) => number
  /** Fractal 2D noise: layers of finer, fainter noise for terrain and clouds: `fbm2D(u, v, { octaves: 5 })`. */
  fbm2D: (x: number, y: number, options?: FbmOptions) => number
  /** Fractal 3D noise. Use `z` for time to animate a 2D field. */
  fbm3D: (x: number, y: number, z: number, options?: FbmOptions) => number
  /**
   * Curl noise: a swirling direction `[x, y]` for particles that flow like smoke. Change `z` over time to animate it.
   * `frequency` scales all three inputs and `amplitude` the result.
   */
  curl2D: (x: number, y: number, z?: number, frequency?: number, amplitude?: number) => [x: number, y: number]

  /**
   * An independent generator derived from this seed and `name`: `random.fork("stars")`.
   * Gives each part of a piece its own sequence, so extra draws in one part don't reshuffle the others.
   */
  fork: (name: string) => Random
}

/** A random seed string for `createRandom`, e.g. to put in the URL so a piece can be reproduced. */
export const randomSeed = () => String(Math.floor(Math.random() * 1_000_000))

/** Creates a seeded random generator. Without a seed, a random one is picked: read it back from `random.seed`. */
export function createRandom(seed: string | number = randomSeed()): Random {
  const hash = hashSeed(seed)
  const next = mulberry32(hash)
  const noise = createNoise(mulberry32(hash ^ 0x9e3779b9))

  const range = (min: number, max?: number) => (max === undefined ? next() * min : min + next() * (max - min))

  const weighted = (weights: readonly number[]) => {
    const total = weights.reduce((sum, w) => sum + w, 0)
    if (!(total > 0)) throw new Error("[canvascraft] weighted() needs weights that add up to more than 0")
    let target = next() * total
    for (let i = 0; i < weights.length; i++) {
      target -= weights[i]!
      if (target < 0) return i
    }
    for (let i = weights.length - 1; i > 0; i--) if (weights[i]! > 0) return i
    return 0
  }

  const random: Random = {
    seed,

    value: next,
    range,
    rangeFloor: (min, max) => Math.floor(range(min, max)),
    gaussian: (mean = 0, std = 1) => {
      const u = 1 - next()
      const v = next()
      return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    },

    boolean: () => next() < 0.5,
    chance: (probability = 0.5) => next() < probability,
    sign: () => (next() < 0.5 ? -1 : 1),
    pick: (items) => {
      if (items.length === 0) throw new Error("[canvascraft] pick() from an empty array")
      return items[Math.floor(next() * items.length)]!
    },
    shuffle: (items) => {
      const out = [...items]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        const tmp = out[i]!
        out[i] = out[j]!
        out[j] = tmp
      }
      return out
    },
    weighted,
    pickWeighted: (items, weights) => {
      if (items.length !== weights.length) throw new Error("[canvascraft] pickWeighted() needs one weight per item")
      return items[weighted(weights)]!
    },

    insideCircle: (radius = 1) => {
      const r = radius * Math.sqrt(next())
      const angle = next() * Math.PI * 2
      return [Math.cos(angle) * r, Math.sin(angle) * r]
    },
    onCircle: (radius = 1) => {
      const angle = next() * Math.PI * 2
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    },
    insideSphere: (radius = 1) => random.onSphere(radius * Math.cbrt(next())),
    onSphere: (radius = 1) => {
      const angle = next() * Math.PI * 2
      const z = next() * 2 - 1
      const r = Math.sqrt(1 - z * z)
      return [Math.cos(angle) * r * radius, Math.sin(angle) * r * radius, z * radius]
    },

    noise1D: (x, frequency = 1, amplitude = 1) => amplitude * noise.noise1D(x * frequency),
    noise2D: (x, y, frequency = 1, amplitude = 1) => amplitude * noise.noise2D(x * frequency, y * frequency),
    noise3D: (x, y, z, frequency = 1, amplitude = 1) =>
      amplitude * noise.noise3D(x * frequency, y * frequency, z * frequency),
    noise4D: (x, y, z, w, frequency = 1, amplitude = 1) =>
      amplitude * noise.noise4D(x * frequency, y * frequency, z * frequency, w * frequency),
    loopNoise: (x, y, playhead, radius = 1, frequency = 1, amplitude = 1) =>
      amplitude * noise.loopNoise(x * frequency, y * frequency, playhead, radius),
    fbm2D: noise.fbm2D,
    fbm3D: noise.fbm3D,
    curl2D: (x, y, z = 0, frequency = 1, amplitude = 1) => {
      const [dx, dy] = noise.curl2D(x * frequency, y * frequency, z * frequency)
      return [dx * amplitude, dy * amplitude]
    },

    fork: (name) => createRandom(`${seed}/${name}`),
  }

  return random
}
