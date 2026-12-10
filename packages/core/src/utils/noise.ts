/**
 * Seeded simplex noise. Every function returns a smooth value in roughly -1..1,
 * and the same inputs always give the same output for the same random source.
 * Create one with `createNoise(random.value)`, or use the noise methods on `createRandom()`.
 */
export interface Noise {
  /** 1D noise, for wobbling a single value: `noise1D(time)`. */
  noise1D: (x: number) => number
  /** 2D noise, for fields and textures: `noise2D(u * 4, v * 4)`. */
  noise2D: (x: number, y: number) => number
  /** 3D noise. Use the third axis for time to animate a 2D field: `noise3D(u, v, time)`. */
  noise3D: (x: number, y: number, z: number) => number
  /** 4D noise. Mostly useful for `loopNoise`, or animating a 3D field. */
  noise4D: (x: number, y: number, z: number, w: number) => number
  /**
   * 2D noise that loops seamlessly as `playhead` goes from 0 to 1, so the last frame matches the first.
   * `radius` sets how much the field changes over one loop (larger is busier).
   */
  loopNoise: (x: number, y: number, playhead: number, radius?: number) => number
  /**
   * Fractal 2D noise: several layers of noise, each finer and fainter than the last,
   * for terrain, clouds and natural-looking flow fields: `fbm2D(u, v, { octaves: 5 })`.
   */
  fbm2D: (x: number, y: number, options?: FbmOptions) => number
  /** Fractal 3D noise. Use the third axis for time to animate a 2D field: `fbm3D(u, v, time)`. */
  fbm3D: (x: number, y: number, z: number, options?: FbmOptions) => number
  /**
   * Curl noise: a direction `[x, y]` that swirls smoothly and never bunches up or spreads out,
   * so particles that follow it flow like smoke or water. Change `z` over time to animate it.
   * Its length varies; use `vec2.normalize` for a unit direction.
   */
  curl2D: (x: number, y: number, z?: number) => [x: number, y: number]
}

/** Options for fractal noise (`fbm2D`, `fbm3D`). */
export interface FbmOptions {
  /** How many layers to add. More layers add finer detail and cost more. Default: `4`. */
  octaves?: number
  /** How much fainter each layer is than the one before. Higher is rougher. Default: `0.5`. */
  gain?: number
  /** How much finer each layer is than the one before. Default: `2`. */
  lacunarity?: number
  /** The frequency of the first layer. Default: `1`. */
  frequency?: number
  /** Scales the result, which stays roughly within `-amplitude..amplitude`. Default: `1`. */
  amplitude?: number
}

const F2 = 0.5 * (Math.sqrt(3) - 1)
const G2 = (3 - Math.sqrt(3)) / 6
const F3 = 1 / 3
const G3 = 1 / 6
const F4 = (Math.sqrt(5) - 1) / 4
const G4 = (5 - Math.sqrt(5)) / 20

function grad2(hash: number, x: number, y: number) {
  const h = hash & 7
  const u = h < 4 ? x : y
  const v = h < 4 ? y : x
  return (h & 1 ? -u : u) + (h & 2 ? -2 * v : 2 * v)
}

function grad3(hash: number, x: number, y: number, z: number) {
  const h = hash & 15
  const u = h < 8 ? x : y
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z
  return (h & 1 ? -u : u) + (h & 2 ? -v : v)
}

function grad4(hash: number, x: number, y: number, z: number, w: number) {
  const h = hash & 31
  const u = h < 24 ? x : y
  const v = h < 16 ? y : z
  const s = h < 8 ? z : w
  return (h & 1 ? -u : u) + (h & 2 ? -v : v) + (h & 4 ? -s : s)
}

function simplexOrder3(x: number, y: number, z: number): readonly [number, number, number, number, number, number] {
  if (x >= y) {
    if (y >= z) return [1, 0, 0, 1, 1, 0]
    if (x >= z) return [1, 0, 0, 1, 0, 1]
    return [0, 0, 1, 1, 0, 1]
  }
  if (y < z) return [0, 0, 1, 0, 1, 1]
  if (x < z) return [0, 1, 0, 0, 1, 1]
  return [0, 1, 0, 1, 1, 0]
}

/** Seeded simplex noise in 1 to 4 dimensions. `random` should return values in `[0, 1)`. */
export function createNoise(random: () => number): Noise {
  const p = new Uint8Array(256).map((_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    const tmp = p[i]!
    p[i] = p[j]!
    p[j] = tmp
  }
  const table = new Uint8Array(512)
  for (let i = 0; i < 512; i++) table[i] = p[i & 255]!

  const perm = (i: number) => table[i]!

  const corner2 = (x: number, y: number, hash: number) => {
    let t = 0.5 - x * x - y * y
    if (t < 0) return 0
    t *= t
    return t * t * grad2(hash, x, y)
  }

  const corner3 = (x: number, y: number, z: number, hash: number) => {
    let t = 0.5 - x * x - y * y - z * z
    if (t < 0) return 0
    t *= t
    return t * t * grad3(hash, x, y, z)
  }

  const corner4 = (x: number, y: number, z: number, w: number, hash: number) => {
    let t = 0.5 - x * x - y * y - z * z - w * w
    if (t < 0) return 0
    t *= t
    return t * t * grad4(hash, x, y, z, w)
  }

  const noise2D = (x: number, y: number) => {
    const s = (x + y) * F2
    const i = Math.floor(x + s)
    const j = Math.floor(y + s)
    const t = (i + j) * G2

    const x0 = x - (i - t)
    const y0 = y - (j - t)
    const i1 = x0 > y0 ? 1 : 0
    const j1 = 1 - i1
    const x1 = x0 - i1 + G2
    const y1 = y0 - j1 + G2
    const x2 = x0 - 1 + 2 * G2
    const y2 = y0 - 1 + 2 * G2

    const ii = i & 255
    const jj = j & 255
    return (
      40 *
      (corner2(x0, y0, perm(ii + perm(jj))) +
        corner2(x1, y1, perm(ii + i1 + perm(jj + j1))) +
        corner2(x2, y2, perm(ii + 1 + perm(jj + 1))))
    )
  }

  const noise3D = (x: number, y: number, z: number) => {
    const s = (x + y + z) * F3
    const i = Math.floor(x + s)
    const j = Math.floor(y + s)
    const k = Math.floor(z + s)
    const t = (i + j + k) * G3
    const x0 = x - (i - t)
    const y0 = y - (j - t)
    const z0 = z - (k - t)
    const [i1, j1, k1, i2, j2, k2] = simplexOrder3(x0, y0, z0)
    const ii = i & 255
    const jj = j & 255
    const kk = k & 255
    return (
      76 *
      (corner3(x0, y0, z0, perm(ii + perm(jj + perm(kk)))) +
        corner3(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, perm(ii + i1 + perm(jj + j1 + perm(kk + k1)))) +
        corner3(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, perm(ii + i2 + perm(jj + j2 + perm(kk + k2)))) +
        corner3(x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, perm(ii + 1 + perm(jj + 1 + perm(kk + 1)))))
    )
  }

  const noise4D = (x: number, y: number, z: number, w: number) => {
    const s = (x + y + z + w) * F4
    const i = Math.floor(x + s)
    const j = Math.floor(y + s)
    const k = Math.floor(z + s)
    const l = Math.floor(w + s)
    const t = (i + j + k + l) * G4
    const x0 = x - (i - t)
    const y0 = y - (j - t)
    const z0 = z - (k - t)
    const w0 = w - (l - t)

    let rx = 0
    let ry = 0
    let rz = 0
    let rw = 0
    if (x0 > y0) rx++
    else ry++
    if (x0 > z0) rx++
    else rz++
    if (x0 > w0) rx++
    else rw++
    if (y0 > z0) ry++
    else rz++
    if (y0 > w0) ry++
    else rw++
    if (z0 > w0) rz++
    else rw++

    const corner = (rank: number, step: number) => (rank >= 3 - step ? 1 : 0)
    const [i1, j1, k1, l1] = [corner(rx, 0), corner(ry, 0), corner(rz, 0), corner(rw, 0)]
    const [i2, j2, k2, l2] = [corner(rx, 1), corner(ry, 1), corner(rz, 1), corner(rw, 1)]
    const [i3, j3, k3, l3] = [corner(rx, 2), corner(ry, 2), corner(rz, 2), corner(rw, 2)]

    const ii = i & 255
    const jj = j & 255
    const kk = k & 255
    const ll = l & 255
    const hash = (a: number, b: number, c: number, d: number) =>
      perm(ii + a + perm(jj + b + perm(kk + c + perm(ll + d))))

    return (
      62 *
      (corner4(x0, y0, z0, w0, hash(0, 0, 0, 0)) +
        corner4(x0 - i1 + G4, y0 - j1 + G4, z0 - k1 + G4, w0 - l1 + G4, hash(i1, j1, k1, l1)) +
        corner4(x0 - i2 + 2 * G4, y0 - j2 + 2 * G4, z0 - k2 + 2 * G4, w0 - l2 + 2 * G4, hash(i2, j2, k2, l2)) +
        corner4(x0 - i3 + 3 * G4, y0 - j3 + 3 * G4, z0 - k3 + 3 * G4, w0 - l3 + 3 * G4, hash(i3, j3, k3, l3)) +
        corner4(x0 - 1 + 4 * G4, y0 - 1 + 4 * G4, z0 - 1 + 4 * G4, w0 - 1 + 4 * G4, hash(1, 1, 1, 1)))
    )
  }

  return {
    noise1D: (x) => noise2D(x, 0),
    noise2D,
    noise3D,
    noise4D,
    loopNoise: (x, y, playhead, radius = 1) => {
      const angle = playhead * Math.PI * 2
      return noise4D(x, y, Math.cos(angle) * radius, Math.sin(angle) * radius)
    },
    fbm2D: (x, y, options) => fractal((f, shift) => noise2D(x * f + shift, y * f + shift), options),
    fbm3D: (x, y, z, options) => fractal((f, shift) => noise3D(x * f + shift, y * f + shift, z * f + shift), options),
    curl2D: (x, y, z = 0) => [
      (noise3D(x, y + EPSILON, z) - noise3D(x, y - EPSILON, z)) / (2 * EPSILON),
      (noise3D(x - EPSILON, y, z) - noise3D(x + EPSILON, y, z)) / (2 * EPSILON),
    ],
  }
}

const OCTAVE_SHIFT = 31.4159
const EPSILON = 1e-4

function fractal(sample: (frequency: number, shift: number) => number, options: FbmOptions = {}) {
  const { octaves = 4, gain = 0.5, lacunarity = 2, frequency = 1, amplitude = 1 } = options
  if (!Number.isInteger(octaves) || octaves < 1) {
    throw new Error(`[canvascraft] fbm needs 1 or more whole octaves, got ${octaves}`)
  }
  let sum = 0
  let total = 0
  let weight = 1
  let f = frequency
  for (let i = 0; i < octaves; i++) {
    sum += weight * sample(f, i * OCTAVE_SHIFT)
    total += weight
    weight *= gain
    f *= lacunarity
  }
  return (amplitude * sum) / total
}
