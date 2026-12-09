import type { Box, Point } from "./geometry"
import type { Vec2 } from "./vec2"

/** The result of `delaunay()`. Every number in it is an index into the points you passed. */
export interface Delaunay {
  /** Triangles as index triples, all wound the same way: clockwise on a canvas, where y points down. */
  triangles: [a: number, b: number, c: number][]
  /** The outer boundary in order, clockwise on a canvas. Collinear input gives the points along the line, end to end. */
  hull: number[]
  /** Every edge of the triangulation once, as index pairs. Handy for drawing the mesh as lines. */
  edges: [a: number, b: number][]
  /**
   * The points joined to point `index` by an edge, in no particular order. Duplicate points have none.
   *
   * @example
   * const mesh = delaunay(points)
   * const crowded = points.filter((_, i) => mesh.neighbors(i).length > 6)
   */
  neighbors(index: number): readonly number[]
}

/**
 * Joins points into triangles so that no point sits inside any triangle's circumcircle.
 * That's the Delaunay triangulation: it avoids long, thin triangles wherever it can.
 * Duplicate points are skipped, and fewer than three distinct points give no triangles.
 * Every number in the result is an index into `points`, so keep colours or sizes in a matching array.
 * Uses a sweep-hull algorithm, fast enough for tens of thousands of points.
 *
 * @example
 * const points = poissonDisk({ width, height, minDistance: 20, random: random.value })
 * for (const [a, b, c] of delaunay(points).triangles) {
 *   context.beginPath()
 *   context.moveTo(...points[a]!)
 *   context.lineTo(...points[b]!)
 *   context.lineTo(...points[c]!)
 *   context.closePath()
 *   context.stroke()
 * }
 */
export function delaunay(points: readonly Vec2[]): Delaunay {
  const count = points.length
  const xs = new Float64Array(count)
  const ys = new Float64Array(count)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (let i = 0; i < count; i++) {
    const [x, y] = points[i]!
    xs[i] = x
    ys[i] = y
    if (x < minX) minX = x
    if (y < minY) minY = y
    if (x > maxX) maxX = x
    if (y > maxY) maxY = y
  }

  const seed = findSeedTriangle(xs, ys, (minX + maxX) / 2, (minY + maxY) / 2)
  if (!seed) {
    const hull = collinearHull(xs, ys)
    const edges = hull.slice(1).map((b, i): [number, number] => [hull[i]!, b])
    return result([], hull, edges, count)
  }

  const i0 = seed[0]
  let [, i1, i2] = seed
  if (orient(xs[i0]!, ys[i0]!, xs[i1]!, ys[i1]!, xs[i2]!, ys[i2]!) < 0) [i1, i2] = [i2, i1]
  const [centerX, centerY] = circumcenter(xs[i0]!, ys[i0]!, xs[i1]!, ys[i1]!, xs[i2]!, ys[i2]!)

  const order = Array.from({ length: count }, (_, i) => i)
  const distances = new Float64Array(count)
  for (let i = 0; i < count; i++) distances[i] = (xs[i]! - centerX) ** 2 + (ys[i]! - centerY) ** 2
  order.sort((a, b) => distances[a]! - distances[b]!)

  const maxTriangles = Math.max(2 * count - 5, 1)
  const corners = new Uint32Array(maxTriangles * 3)
  const twins = new Int32Array(maxTriangles * 3)
  let cornerCount = 0

  const hashSize = Math.ceil(Math.sqrt(count))
  const hullHash = new Int32Array(hashSize).fill(-1)
  const hullNext = new Uint32Array(count)
  const hullPrev = new Uint32Array(count)
  const hullEdge = new Uint32Array(count)
  const edgeStack: number[] = []
  let hullStart = i0

  const hashKey = (x: number, y: number) => Math.floor(pseudoAngle(x - centerX, y - centerY) * hashSize) % hashSize

  const link = (a: number, b: number) => {
    twins[a] = b
    if (b !== -1) twins[b] = a
  }

  const addTriangle = (a: number, b: number, c: number, twinAB: number, twinBC: number, twinCA: number) => {
    const t = cornerCount
    corners[t] = a
    corners[t + 1] = b
    corners[t + 2] = c
    link(t, twinAB)
    link(t + 1, twinBC)
    link(t + 2, twinCA)
    cornerCount += 3
    return t
  }

  const legalize = (start: number) => {
    let a = start
    let ar: number
    for (;;) {
      const b = twins[a]!
      const a0 = a - (a % 3)
      ar = a0 + ((a + 2) % 3)

      if (b === -1) {
        if (edgeStack.length === 0) break
        a = edgeStack.pop()!
        continue
      }

      const b0 = b - (b % 3)
      const al = a0 + ((a + 1) % 3)
      const bl = b0 + ((b + 2) % 3)
      const p0 = corners[ar]!
      const pr = corners[a]!
      const pl = corners[al]!
      const p1 = corners[bl]!

      if (!inCircle(xs[p0]!, ys[p0]!, xs[pr]!, ys[pr]!, xs[pl]!, ys[pl]!, xs[p1]!, ys[p1]!)) {
        if (edgeStack.length === 0) break
        a = edgeStack.pop()!
        continue
      }

      corners[a] = p1
      corners[b] = p0

      const twinBl = twins[bl]!
      if (twinBl === -1) {
        let e = hullStart
        do {
          if (hullEdge[e] === bl) {
            hullEdge[e] = a
            break
          }
          e = hullPrev[e]!
        } while (e !== hullStart)
      }
      link(a, twinBl)
      link(b, twins[ar]!)
      link(ar, bl)
      edgeStack.push(b0 + ((b + 1) % 3))
    }
    return ar
  }

  hullNext[i0] = hullPrev[i2] = i1
  hullNext[i1] = hullPrev[i0] = i2
  hullNext[i2] = hullPrev[i1] = i0
  hullEdge[i0] = 0
  hullEdge[i1] = 1
  hullEdge[i2] = 2
  hullHash[hashKey(xs[i0]!, ys[i0]!)] = i0
  hullHash[hashKey(xs[i1]!, ys[i1]!)] = i1
  hullHash[hashKey(xs[i2]!, ys[i2]!)] = i2
  addTriangle(i0, i1, i2, -1, -1, -1)

  const isVisible = (from: number, to: number, x: number, y: number) =>
    orient(xs[from]!, ys[from]!, xs[to]!, ys[to]!, x, y) < 0

  let previousX = NaN
  let previousY = NaN
  for (const p of order) {
    const x = xs[p]!
    const y = ys[p]!
    if (Math.abs(x - previousX) <= EPSILON && Math.abs(y - previousY) <= EPSILON) continue
    previousX = x
    previousY = y
    if (p === i0 || p === i1 || p === i2) continue

    let start = 0
    for (let j = 0, key = hashKey(x, y); j < hashSize; j++) {
      start = hullHash[(key + j) % hashSize]!
      if (start !== -1 && start !== hullNext[start]) break
    }
    start = hullPrev[start]!

    let e = start
    let q = hullNext[e]!
    while (!isVisible(e, q, x, y)) {
      e = q
      q = hullNext[e]!
      if (e === start) {
        e = -1
        break
      }
    }
    if (e === -1) continue

    let t = addTriangle(e, p, hullNext[e]!, -1, -1, hullEdge[e]!)
    hullEdge[p] = legalize(t + 2)
    hullEdge[e] = t

    let n = hullNext[e]!
    q = hullNext[n]!
    while (isVisible(n, q, x, y)) {
      t = addTriangle(n, p, q, hullEdge[p], -1, hullEdge[n]!)
      hullEdge[p] = legalize(t + 2)
      hullNext[n] = n
      n = q
      q = hullNext[n]!
    }

    if (e === start) {
      q = hullPrev[e]!
      while (isVisible(q, e, x, y)) {
        t = addTriangle(q, p, e, -1, hullEdge[e]!, hullEdge[q]!)
        legalize(t + 2)
        hullEdge[q] = t
        hullNext[e] = e
        e = q
        q = hullPrev[e]!
      }
    }

    hullStart = hullPrev[p] = e
    hullNext[e] = hullPrev[n] = p
    hullNext[p] = n
    hullHash[hashKey(x, y)] = p
    hullHash[hashKey(xs[e]!, ys[e]!)] = e
  }

  const triangles: [number, number, number][] = []
  for (let t = 0; t < cornerCount; t += 3) triangles.push([corners[t]!, corners[t + 1]!, corners[t + 2]!])

  const hull: number[] = []
  let e = hullStart
  do {
    hull.push(e)
    e = hullNext[e]!
  } while (e !== hullStart)

  const edges: [number, number][] = []
  for (let e = 0; e < cornerCount; e++) {
    if (twins[e]! > e) continue
    edges.push([corners[e]!, corners[e % 3 === 2 ? e - 2 : e + 1]!])
  }

  return result(triangles, hull, edges, count)
}

function result(
  triangles: [number, number, number][],
  hull: number[],
  edges: [number, number][],
  count: number,
): Delaunay {
  let adjacent: number[][] | undefined
  return {
    triangles,
    hull,
    edges,
    neighbors(index) {
      if (!adjacent) {
        adjacent = Array.from({ length: count }, () => [])
        for (const [a, b] of edges) {
          adjacent[a]!.push(b)
          adjacent[b]!.push(a)
        }
      }
      return adjacent[index] ?? []
    },
  }
}

/**
 * Splits `box` into one cell per point: each cell is the area closer to its point than to any other.
 * `cells[i]` belongs to `points[i]` and runs clockwise on a canvas. A repeated point gets its cell
 * at its first index and `[]` for every later copy. Pass a mesh you already have to skip triangulating again.
 *
 * @example
 * const cells = voronoi(points, [[0, 0], [width, height]])
 * for (const cell of cells) {
 *   context.beginPath()
 *   for (const [x, y] of cell) context.lineTo(x, y)
 *   context.closePath()
 *   context.stroke()
 * }
 */
export function voronoi(points: readonly Vec2[], box: Box, mesh: Delaunay = delaunay(points)): Point[][] {
  const [[minX, minY], [maxX, maxY]] = box
  const copies = new Map<string, number[]>()
  points.forEach(([x, y], i) => {
    const key = `${x},${y}`
    const group = copies.get(key)
    if (group) group.push(i)
    else copies.set(key, [i])
  })

  const cells: Point[][] = points.map(() => [])
  for (const group of copies.values()) {
    const source = group.find((i) => mesh.neighbors(i).length > 0) ?? group[0]!
    const [px, py] = points[source]!
    let cell: Point[] = [
      [minX, minY],
      [maxX, minY],
      [maxX, maxY],
      [minX, maxY],
    ]
    for (const neighbor of mesh.neighbors(source)) {
      const [nx, ny] = points[neighbor]!
      cell = clipToHalfPlane(cell, nx - px, ny - py, ((nx - px) * (nx + px) + (ny - py) * (ny + py)) / 2)
      if (cell.length === 0) break
    }
    cells[group[0]!] = cell
  }
  return cells
}

/**
 * Evens out points by moving each one to the centre of its Voronoi cell (Lloyd relaxation).
 * One or two iterations soften clumps but keep some randomness, and more give a tidy, cell-like spacing.
 * Returns new points in the same order. A point outside `box`, or a repeated copy, stays where it is.
 *
 * @example
 * const scattered = Array.from({ length: 300 }, () => [random.range(0, width), random.range(0, height)] as const)
 * const points = relax(scattered, [[0, 0], [width, height]], 3)
 */
export function relax(points: readonly Vec2[], box: Box, iterations = 1): Point[] {
  let current: Point[] = points.map(([x, y]) => [x, y])
  for (let i = 0; i < iterations; i++) {
    const cells = voronoi(current, box)
    current = current.map((point, j) => centroid(cells[j]!) ?? point)
  }
  return current
}

function centroid(polygon: readonly Point[]): Point | undefined {
  if (polygon.length === 0) return undefined
  let area = 0
  let x = 0
  let y = 0
  for (let i = 0; i < polygon.length; i++) {
    const [ax, ay] = polygon[i]!
    const [bx, by] = polygon[(i + 1) % polygon.length]!
    const cross = ax * by - bx * ay
    area += cross
    x += (ax + bx) * cross
    y += (ay + by) * cross
  }
  if (Math.abs(area) < EPSILON) return undefined
  return [x / (3 * area), y / (3 * area)]
}

function clipToHalfPlane(polygon: Point[], nx: number, ny: number, limit: number): Point[] {
  const clipped: Point[] = []
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!
    const b = polygon[(i + 1) % polygon.length]!
    const da = a[0] * nx + a[1] * ny - limit
    const db = b[0] * nx + b[1] * ny - limit
    if (da <= 0) clipped.push(a)
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db)
      clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return clipped
}

const EPSILON = 2 ** -52

function findSeedTriangle(
  xs: Float64Array,
  ys: Float64Array,
  centerX: number,
  centerY: number,
): [number, number, number] | undefined {
  const count = xs.length
  let i0 = -1
  let i1 = -1
  let i2 = -1
  let best = Infinity
  for (let i = 0; i < count; i++) {
    const d = (xs[i]! - centerX) ** 2 + (ys[i]! - centerY) ** 2
    if (d < best) {
      i0 = i
      best = d
    }
  }
  if (i0 === -1) return undefined

  best = Infinity
  for (let i = 0; i < count; i++) {
    const d = (xs[i]! - xs[i0]!) ** 2 + (ys[i]! - ys[i0]!) ** 2
    if (d > 0 && d < best) {
      i1 = i
      best = d
    }
  }
  if (i1 === -1) return undefined

  best = Infinity
  for (let i = 0; i < count; i++) {
    const r = circumradiusSquared(xs[i0]!, ys[i0]!, xs[i1]!, ys[i1]!, xs[i]!, ys[i]!)
    if (r < best) {
      i2 = i
      best = r
    }
  }
  if (i2 === -1) return undefined

  return [i0, i1, i2]
}

function collinearHull(xs: Float64Array, ys: Float64Array) {
  const count = xs.length
  if (count === 0) return []
  let dx = 0
  let dy = 0
  for (let i = 1; i < count && dx === 0 && dy === 0; i++) {
    dx = xs[i]! - xs[0]!
    dy = ys[i]! - ys[0]!
  }
  const along = new Float64Array(count)
  for (let i = 0; i < count; i++) along[i] = (xs[i]! - xs[0]!) * dx + (ys[i]! - ys[0]!) * dy
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => along[a]! - along[b]! || a - b)
  const hull: number[] = []
  let last = -Infinity
  for (const i of order) {
    if (along[i]! > last) {
      hull.push(i)
      last = along[i]!
    }
  }
  return hull
}

function pseudoAngle(dx: number, dy: number) {
  const p = dx / (Math.abs(dx) + Math.abs(dy))
  return (dy > 0 ? 3 - p : 1 + p) / 4
}

function sureCross(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  const l = (bx - ax) * (cy - ay)
  const r = (by - ay) * (cx - ax)
  return Math.abs(l - r) >= 3.3306690738754716e-16 * Math.abs(l + r) ? l - r : 0
}

function orient(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  return sureCross(ax, ay, bx, by, cx, cy) || sureCross(bx, by, cx, cy, ax, ay) || sureCross(cx, cy, ax, ay, bx, by)
}

function inCircle(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, px: number, py: number) {
  const adx = ax - px
  const ady = ay - py
  const bdx = bx - px
  const bdy = by - py
  const cdx = cx - px
  const cdy = cy - py
  const a = adx * adx + ady * ady
  const b = bdx * bdx + bdy * bdy
  const c = cdx * cdx + cdy * cdy
  return adx * (bdy * c - b * cdy) - ady * (bdx * c - b * cdx) + a * (bdx * cdy - bdy * cdx) > 0
}

function circumradiusSquared(ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  const [x, y] = circumcenter(ax, ay, bx, by, cx, cy)
  const r = (x - ax) ** 2 + (y - ay) ** 2
  return Number.isFinite(r) ? r : Infinity
}

function circumcenter(ax: number, ay: number, bx: number, by: number, cx: number, cy: number): [number, number] {
  const dx = bx - ax
  const dy = by - ay
  const ex = cx - ax
  const ey = cy - ay
  const bl = dx * dx + dy * dy
  const cl = ex * ex + ey * ey
  const d = 0.5 / (dx * ey - dy * ex)
  return [ax + (ey * bl - dy * cl) * d, ay + (dx * cl - ex * bl) * d]
}
