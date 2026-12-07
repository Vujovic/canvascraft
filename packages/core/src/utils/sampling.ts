// Grids

/**
 * UV coordinates (0..1) of a `cols` × `rows` grid, row by row.
 * By default points sit at cell centres, so `grid(2)` gives `[0.25, 0.25]`, `[0.75, 0.25]`, …
 * With `endpoints: true` they run edge to edge instead, from 0 to 1 inclusive.
 * Map to the canvas with `lerp(margin, width - margin, u)`.
 */
export function grid(cols: number, rows = cols, { endpoints = false } = {}): [u: number, v: number][] {
  const position = (i: number, count: number) => (endpoints ? (count <= 1 ? 0.5 : i / (count - 1)) : (i + 0.5) / count)
  const points: [number, number][] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) points.push([position(col, cols), position(row, rows)])
  }
  return points
}

// Scattering

export interface PoissonDiskOptions {
  /** Width of the area to fill, in your sketch's units. */
  width: number
  /** Height of the area to fill. */
  height: number
  /** The minimum distance between any two points. */
  minDistance: number
  /** A function returning values in `[0, 1)`. Pass `random.value` for a seeded, reproducible result. */
  random?: () => number
  /** Candidates tried around each point before giving up on it. Higher fills more evenly but runs slower. */
  attempts?: number
}

/**
 * Evenly scattered points with no two closer than `minDistance`, using Bridson's algorithm.
 * Looks natural, unlike a jittered grid or pure randomness, which clumps:
 * `poissonDisk({ width, height, minDistance: 1, random: random.value })`.
 */
export function poissonDisk({
  width,
  height,
  minDistance,
  random = Math.random,
  attempts = 30,
}: PoissonDiskOptions): [x: number, y: number][] {
  if (!(minDistance > 0)) throw new Error("[canvascraft] poissonDisk() needs a minDistance above 0")

  const cellSize = minDistance / Math.SQRT2
  const cols = Math.ceil(width / cellSize)
  const rows = Math.ceil(height / cellSize)
  const cells = new Int32Array(cols * rows).fill(-1)
  const points: [number, number][] = []
  const active: number[] = []

  const cellOf = (x: number, y: number) => Math.floor(y / cellSize) * cols + Math.floor(x / cellSize)

  const isFarEnough = (x: number, y: number) => {
    const col = Math.floor(x / cellSize)
    const row = Math.floor(y / cellSize)
    for (let r = Math.max(0, row - 2); r <= Math.min(rows - 1, row + 2); r++) {
      for (let c = Math.max(0, col - 2); c <= Math.min(cols - 1, col + 2); c++) {
        const index = cells[r * cols + c]!
        if (index === -1) continue
        const [px, py] = points[index]!
        if ((px - x) ** 2 + (py - y) ** 2 < minDistance * minDistance) return false
      }
    }
    return true
  }

  const add = (x: number, y: number) => {
    cells[cellOf(x, y)] = points.length
    active.push(points.length)
    points.push([x, y])
  }

  add(random() * width, random() * height)

  while (active.length > 0) {
    const slot = Math.floor(random() * active.length)
    const [x, y] = points[active[slot]!]!
    let placed = false

    for (let i = 0; i < attempts; i++) {
      const angle = random() * Math.PI * 2
      const distance = minDistance * (1 + random())
      const nx = x + Math.cos(angle) * distance
      const ny = y + Math.sin(angle) * distance
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || !isFarEnough(nx, ny)) continue
      add(nx, ny)
      placed = true
      break
    }

    if (!placed) active.splice(slot, 1)
  }

  return points
}
