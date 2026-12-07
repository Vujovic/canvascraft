export interface Noise {
  noise2D(x: number, y: number): number
  noise3D(x: number, y: number, z: number): number
}

const F2 = 0.5 * (Math.sqrt(3) - 1)
const G2 = (3 - Math.sqrt(3)) / 6
const F3 = 1 / 3
const G3 = 1 / 6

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

function simplexOrder(x: number, y: number, z: number): readonly [number, number, number, number, number, number] {
  if (x >= y) {
    if (y >= z) return [1, 0, 0, 1, 1, 0]
    if (x >= z) return [1, 0, 0, 1, 0, 1]
    return [0, 0, 1, 1, 0, 1]
  }
  if (y < z) return [0, 0, 1, 0, 1, 1]
  if (x < z) return [0, 1, 0, 0, 1, 1]
  return [0, 1, 0, 1, 1, 0]
}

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
    let t = 0.6 - x * x - y * y - z * z
    if (t < 0) return 0
    t *= t
    return t * t * grad3(hash, x, y, z)
  }

  return {
    noise2D(x, y) {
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
    },

    noise3D(x, y, z) {
      const s = (x + y + z) * F3
      const i = Math.floor(x + s)
      const j = Math.floor(y + s)
      const k = Math.floor(z + s)
      const t = (i + j + k) * G3
      const x0 = x - (i - t)
      const y0 = y - (j - t)
      const z0 = z - (k - t)
      const [i1, j1, k1, i2, j2, k2] = simplexOrder(x0, y0, z0)
      const ii = i & 255
      const jj = j & 255
      const kk = k & 255
      return (
        32 *
        (corner3(x0, y0, z0, perm(ii + perm(jj + perm(kk)))) +
          corner3(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, perm(ii + i1 + perm(jj + j1 + perm(kk + k1)))) +
          corner3(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, perm(ii + i2 + perm(jj + j2 + perm(kk + k2)))) +
          corner3(x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3, perm(ii + 1 + perm(jj + 1 + perm(kk + 1)))))
      )
    },
  }
}
