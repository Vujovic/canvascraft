import { createNoise } from "./noise"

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

export interface Random {
  readonly seed: string | number
  value: () => number
  range: (min: number, max?: number) => number
  rangeFloor: (min: number, max?: number) => number
  boolean: () => boolean
  chance: (probability?: number) => boolean
  sign: () => 1 | -1
  pick: <T>(items: readonly T[]) => T
  shuffle: <T>(items: readonly T[]) => T[]
  gaussian: (mean?: number, std?: number) => number
  insideCircle: (radius?: number) => [x: number, y: number]
  onCircle: (radius?: number) => [x: number, y: number]
  noise2D: (x: number, y: number, frequency?: number, amplitude?: number) => number
  noise3D: (x: number, y: number, z: number, frequency?: number, amplitude?: number) => number
}

export function createRandom(seed: string | number = Math.floor(Math.random() * 1_000_000)): Random {
  const hash = hashSeed(seed)
  const next = mulberry32(hash)
  const noise = createNoise(mulberry32(hash ^ 0x9e3779b9))

  const range = (min: number, max?: number) => (max === undefined ? next() * min : min + next() * (max - min))

  return {
    seed,
    value: next,
    range,
    rangeFloor: (min, max) => Math.floor(range(min, max)),
    boolean: () => next() < 0.5,
    chance: (probability = 0.5) => next() < probability,
    sign: () => (next() < 0.5 ? -1 : 1),

    pick(items) {
      if (items.length === 0) throw new Error("[canvascraft] pick() from an empty array")
      return items[Math.floor(next() * items.length)]!
    },

    shuffle(items) {
      const out = [...items]
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1))
        const tmp = out[i]!
        out[i] = out[j]!
        out[j] = tmp
      }
      return out
    },

    gaussian(mean = 0, std = 1) {
      const u = 1 - next()
      const v = next()
      return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    },

    insideCircle(radius = 1) {
      const r = radius * Math.sqrt(next())
      const angle = next() * Math.PI * 2
      return [Math.cos(angle) * r, Math.sin(angle) * r]
    },

    onCircle(radius = 1) {
      const angle = next() * Math.PI * 2
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    },

    noise2D: (x, y, frequency = 1, amplitude = 1) => amplitude * noise.noise2D(x * frequency, y * frequency),
    noise3D: (x, y, z, frequency = 1, amplitude = 1) =>
      amplitude * noise.noise3D(x * frequency, y * frequency, z * frequency),
  }
}
