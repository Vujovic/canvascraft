import { add, cross, distance, dot, lerp, scale, sub, type Vec2 } from "./vec2"

/** A list of points: a polyline, or a polygon when closed. */
export type Path = readonly Vec2[]

/** An axis-aligned box as `[[minX, minY], [maxX, maxY]]`, the shape `bounds()` returns. */
export type Box = readonly [min: Vec2, max: Vec2]

/** A point the geometry helpers return. Unlike `Vec2` it isn't readonly, so you can change it in place. */
export type Point = [x: number, y: number]

/**
 * A regular polygon with `sides` corners on a circle of `radius`. The first corner sits at `angle`
 * (default: straight up), and the rest follow clockwise on the canvas.
 *
 * @example
 * const hexagon = geometry.polygon([width / 2, height / 2], 100, 6)
 */
export function polygon(center: Vec2, radius: number, sides: number, angle = -Math.PI / 2): Point[] {
  if (!Number.isInteger(sides) || sides < 3)
    throw new Error(`[canvascraft] polygon() needs 3 or more whole sides, got ${sides}`)
  return Array.from({ length: sides }, (_, i) => onCircle(center, radius, angle + (i / sides) * Math.PI * 2))
}

/**
 * A star with `points` tips on the `outer` radius and the dips between them on the `inner` radius.
 * The first tip sits at `angle` (default: straight up).
 *
 * @example
 * const star = geometry.star([width / 2, height / 2], 100, 40, 5)
 */
export function star(center: Vec2, outer: number, inner: number, points: number, angle = -Math.PI / 2): Point[] {
  if (!Number.isInteger(points) || points < 2)
    throw new Error(`[canvascraft] star() needs 2 or more whole points, got ${points}`)
  return Array.from({ length: points * 2 }, (_, i) =>
    onCircle(center, i % 2 === 0 ? outer : inner, angle + (i / (points * 2)) * Math.PI * 2),
  )
}

/**
 * A circle as a polygon of `segments` points, starting on the right and running clockwise on the canvas.
 * Use it where you need points, such as hatching, clipping or plotting; for plain drawing, `context.arc` is smoother.
 *
 * @example
 * const ring = geometry.circle([width / 2, height / 2], 100, 128)
 */
export const circle = (center: Vec2, radius: number, segments = 64): Point[] => polygon(center, radius, segments, 0)

/** The smallest box containing every point: `[[minX, minY], [maxX, maxY]]`. Throws on an empty list. */
export function bounds(points: Path): [min: Point, max: Point] {
  if (points.length === 0) throw new Error("[canvascraft] bounds() needs at least one point")
  const min: Point = [Infinity, Infinity]
  const max: Point = [-Infinity, -Infinity]
  for (const [x, y] of points) {
    min[0] = Math.min(min[0], x)
    min[1] = Math.min(min[1], y)
    max[0] = Math.max(max[0], x)
    max[1] = Math.max(max[1], y)
  }
  return [min, max]
}

/** The total length of a path, including the closing segment when `closed`. */
export function pathLength(path: Path, closed = false) {
  let total = 0
  for (let i = 1; i < path.length; i++) total += distance(path[i - 1]!, path[i]!)
  if (closed && path.length > 2) total += distance(path.at(-1)!, path[0]!)
  return total
}

/**
 * The signed area of a polygon. It's positive when the points run counter-clockwise with y up,
 * which is clockwise on a canvas, where y points down. Use `Math.abs` for the size.
 */
export function polygonArea(polygon: Path) {
  let sum = 0
  for (let i = 0; i < polygon.length; i++) sum += cross(polygon[i]!, polygon[(i + 1) % polygon.length]!)
  return sum / 2
}

/** Whether `point` is inside `polygon` (even-odd rule). Points exactly on an edge may go either way. */
export function pointInPolygon(point: Vec2, polygon: Path) {
  const [x, y] = point
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!
    const [xj, yj] = polygon[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/**
 * Where segment a→b crosses segment c→d, or `null` when they don't touch.
 * Parallel segments give `null`, even when they overlap.
 *
 * @example
 * const hit = geometry.segmentIntersection(ray[0], ray[1], wall[0], wall[1])
 * if (hit) context.arc(hit[0], hit[1], 4, 0, Math.PI * 2)
 */
export function segmentIntersection(a: Vec2, b: Vec2, c: Vec2, d: Vec2): Point | null {
  const r = sub(b, a)
  const s = sub(d, c)
  const denominator = cross(r, s)
  if (denominator === 0) return null
  const ac = sub(c, a)
  const t = cross(ac, s) / denominator
  const u = cross(ac, r) / denominator
  if (t < 0 || t > 1 || u < 0 || u > 1) return null
  return lerp(a, b, t)
}

/**
 * The point on segment a→b nearest to `point`. Use `vec2.distance(point, nearest)` for how far away it is.
 *
 * @example
 * const nearest = geometry.closestPointOnSegment(pointer, a, b)
 */
export function closestPointOnSegment(point: Vec2, a: Vec2, b: Vec2): Point {
  const ab = sub(b, a)
  const lengthSq = dot(ab, ab)
  if (lengthSq === 0) return [a[0], a[1]]
  return lerp(a, b, Math.min(1, Math.max(0, dot(sub(point, a), ab) / lengthSq)))
}

/** Whether `a`, `b` and `c` lie on one line, within `epsilon` (an area, in your units squared). */
export const arePointsCollinear = (a: Vec2, b: Vec2, c: Vec2, epsilon = 1e-9) =>
  Math.abs(cross(sub(b, a), sub(c, a))) <= epsilon

/** Removes consecutive points closer than `epsilon` to the previous one. */
export function removeDuplicatePoints(path: Path, epsilon = 1e-9): Point[] {
  const out: Point[] = []
  for (const p of path) {
    const last = out.at(-1)
    if (!last || distance(last, p) > epsilon) out.push([p[0], p[1]])
  }
  return out
}

/**
 * Removes points in the middle of straight runs, keeping the shape: `[[0, 0], [1, 0], [2, 0]]` becomes
 * `[[0, 0], [2, 0]]`. A point where the path doubles back on itself is kept.
 */
export function removeCollinearPoints(path: Path, epsilon = 1e-9): Point[] {
  if (path.length < 3) return path.map(([x, y]) => [x, y])
  const out: Point[] = [[path[0]![0], path[0]![1]]]
  for (let i = 1; i < path.length - 1; i++) {
    const a = out.at(-1)!
    const b = path[i]!
    const c = path[i + 1]!
    const straight = arePointsCollinear(a, b, c, epsilon) && dot(sub(b, a), sub(c, b)) >= 0
    if (!straight) out.push([b[0], b[1]])
  }
  const last = path.at(-1)!
  out.push([last[0], last[1]])
  return out
}

/** Cuts polylines to the parts inside `box`. A line that leaves and re-enters becomes several lines. */
export const clipPolylinesToBox = (lines: readonly Path[], box: Box) =>
  clipPolylines(lines, (p, q) => clipSegmentToBox(p, q, box))

/** Cuts polylines to the parts inside a circle. A line that leaves and re-enters becomes several lines. */
export const clipPolylinesToCircle = (lines: readonly Path[], center: Vec2, radius: number) =>
  clipPolylines(lines, (p, q) => clipSegmentToCircle(p, q, center, radius))

/** Cuts a polygon to `box`, keeping it closed (Sutherland–Hodgman). Returns `[]` when nothing is inside. */
export function clipPolygonToBox(polygon: Path, box: Box): Point[] {
  const [[minX, minY], [maxX, maxY]] = box
  const edges: [inside: (p: Vec2) => boolean, axis: 0 | 1, value: number][] = [
    [(p) => p[0] >= minX, 0, minX],
    [(p) => p[0] <= maxX, 0, maxX],
    [(p) => p[1] >= minY, 1, minY],
    [(p) => p[1] <= maxY, 1, maxY],
  ]
  let output: Point[] = polygon.map(([x, y]) => [x, y])
  for (const [inside, axis, value] of edges) {
    const input = output
    output = []
    for (let i = 0; i < input.length; i++) {
      const current = input[i]!
      const previous = input[(i + input.length - 1) % input.length]!
      const crossing = () => lerp(previous, current, (value - previous[axis]) / (current[axis] - previous[axis]))
      if (inside(current)) {
        if (!inside(previous)) output.push(crossing())
        output.push(current)
      } else if (inside(previous)) {
        output.push(crossing())
      }
    }
  }
  return output
}

/**
 * Parallel lines at `angle` (radians), `spacing` apart, filling `box`. Each line is a two-point segment.
 * Lines are centred on the box, so the pattern stays put when the box grows.
 */
export function hatchLines(box: Box, angle: number, spacing: number): [Point, Point][] {
  checkSpacing(spacing)
  const [[minX, minY], [maxX, maxY]] = box
  const center: Vec2 = [(minX + maxX) / 2, (minY + maxY) / 2]
  const reach = Math.hypot(maxX - minX, maxY - minY) / 2
  const direction: Vec2 = [Math.cos(angle) * reach, Math.sin(angle) * reach]
  const normal: Vec2 = [-Math.sin(angle), Math.cos(angle)]
  const lines: Path[] = []
  const count = Math.floor(reach / spacing)
  for (let k = -count; k <= count; k++) {
    const p: Vec2 = [center[0] + normal[0] * k * spacing, center[1] + normal[1] * k * spacing]
    lines.push([sub(p, direction), [p[0] + direction[0], p[1] + direction[1]]])
  }
  return clipPolylinesToBox(lines, box).map((line) => [line[0]!, line.at(-1)!])
}

/**
 * Fills a shape with parallel lines at `angle` (radians), `spacing` apart, for pen plotters.
 * Pass one polygon, or several rings where inner rings cut holes (even-odd rule). Each line is a two-point segment.
 */
export function hatchPolygon(shape: Path | readonly Path[], angle: number, spacing: number): [Point, Point][] {
  checkSpacing(spacing)
  const rings = isRingList(shape) ? shape : [shape]
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const toLocal = ([x, y]: Vec2): Point => [x * cos + y * sin, -x * sin + y * cos]
  const toWorld = ([x, y]: Vec2): Point => [x * cos - y * sin, x * sin + y * cos]
  const local = rings.map((ring) => ring.map(toLocal))
  const all = local.flat()
  if (all.length === 0) return []
  const [[, minY], [, maxY]] = bounds(all)
  const centerY = (minY + maxY) / 2

  const segments: [Point, Point][] = []
  const first = Math.ceil((minY - centerY) / spacing)
  const last = Math.floor((maxY - centerY) / spacing)
  for (let k = first; k <= last; k++) {
    const y = centerY + k * spacing
    const xs: number[] = []
    for (const ring of local) {
      for (let i = 0; i < ring.length; i++) {
        const [ax, ay] = ring[i]!
        const [bx, by] = ring[(i + 1) % ring.length]!
        if (ay <= y !== by <= y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax))
      }
    }
    xs.sort((a, b) => a - b)
    for (let i = 0; i + 1 < xs.length; i += 2) segments.push([toWorld([xs[i]!, y]), toWorld([xs[i + 1]!, y])])
  }
  return segments
}

/**
 * Rounds corners by cutting each one, `iterations` times (Chaikin's algorithm). Open paths keep their end points.
 * Each iteration roughly doubles the point count, so 2 to 4 is usually enough.
 */
export function chaikin(path: Path, iterations = 1, closed = false): Point[] {
  let points: Point[] = path.map(([x, y]) => [x, y])
  for (let n = 0; n < iterations && points.length > 2; n++) {
    const next: Point[] = closed ? [] : [points[0]!]
    const segmentCount = closed ? points.length : points.length - 1
    for (let i = 0; i < segmentCount; i++) {
      const a = points[i]!
      const b = points[(i + 1) % points.length]!
      next.push(lerp(a, b, 0.25), lerp(a, b, 0.75))
    }
    if (!closed) next.push(points.at(-1)!)
    points = next
  }
  return points
}

/**
 * A smooth curve through every point, with `segments` points per span (centripetal Catmull–Rom,
 * which never loops or overshoots into cusps). With `closed`, the curve wraps back to the start.
 */
export function catmullRom(points: Path, segments = 8, closed = false): Point[] {
  const n = points.length
  if (n < 3) return points.map(([x, y]) => [x, y])
  const mirror = (a: Vec2, b: Vec2): Vec2 => [2 * a[0] - b[0], 2 * a[1] - b[1]]
  const at = (i: number): Vec2 => {
    if (closed) return points[((i % n) + n) % n]!
    if (i < 0) return mirror(points[0]!, points[1]!)
    if (i >= n) return mirror(points[n - 1]!, points[n - 2]!)
    return points[i]!
  }
  const out: Point[] = []
  const spans = closed ? n : n - 1
  for (let i = 0; i < spans; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)]
    for (let j = 0; j < segments; j++) out.push(curvePoint(p0, p1, p2, p3, j / segments))
  }
  const end = closed ? points[0]! : points[n - 1]!
  out.push([end[0], end[1]])
  return out
}

/**
 * The point at `t` (0 to 1) on one span of a Catmull–Rom curve: the curve runs from `b` (t = 0) to `c` (t = 1),
 * and `a` and `d` are the points before and after, which shape how it bends. It's the same centripetal curve that
 * `catmullRom()` draws, so points you place with it sit exactly on that line:
 * `curvePoint([0, 0], [10, 0], [20, 0], [30, 0], 0.5)` gives `[15, 0]`.
 */
export const curvePoint = (a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Point => catmullRomSpan(a, b, c, d, t)[0]

/**
 * The direction of the Catmull–Rom span from `curvePoint` at `t`, as a vector whose length is the curve's speed there.
 * `vec2.angle(tangent)` turns a shape to follow the curve, and `vec2.rotate(tangent, Math.PI / 2)` gives the normal:
 * `curveTangent([0, 0], [10, 0], [20, 0], [30, 0], 0.5)` gives `[10, 0]`.
 */
export const curveTangent = (a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Point => catmullRomSpan(a, b, c, d, t)[1]

/**
 * The point at `t` (0 to 1) on a cubic Bézier curve from `a` to `d`, with control points `b` and `c`.
 * It's the same curve as `context.moveTo(...a)` then `context.bezierCurveTo(...b, ...c, ...d)`:
 * `bezierPoint([0, 0], [0, 10], [10, 10], [10, 0], 0.5)` gives `[5, 7.5]`.
 */
export function bezierPoint(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Point {
  const u = 1 - t
  const wa = u * u * u
  const wb = 3 * u * u * t
  const wc = 3 * u * t * t
  const wd = t * t * t
  return [wa * a[0] + wb * b[0] + wc * c[0] + wd * d[0], wa * a[1] + wb * b[1] + wc * c[1] + wd * d[1]]
}

/**
 * The direction of the cubic Bézier from `bezierPoint` at `t`, as a vector whose length is the curve's speed there.
 * `vec2.angle(tangent)` turns a shape to follow the curve, and `vec2.rotate(tangent, Math.PI / 2)` gives the normal:
 * `bezierTangent([0, 0], [0, 10], [10, 10], [10, 0], 0.5)` gives `[15, 0]`.
 */
export function bezierTangent(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Point {
  const u = 1 - t
  const wa = 3 * u * u
  const wb = 6 * u * t
  const wc = 3 * t * t
  return [
    wa * (b[0] - a[0]) + wb * (c[0] - b[0]) + wc * (d[0] - c[0]),
    wa * (b[1] - a[1]) + wb * (c[1] - b[1]) + wc * (d[1] - c[1]),
  ]
}

/**
 * Points every `spacing` along a path, starting at its first point: for dashes, stippling along a line,
 * or animating a line being drawn. The last point is only included if it lands exactly on a step.
 */
export function resample(path: Path, spacing: number): Point[] {
  checkSpacing(spacing)
  if (path.length === 0) return []
  const out: Point[] = [[path[0]![0], path[0]![1]]]
  let carried = 0
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    const length = distance(a, b)
    let position = spacing - carried
    while (position <= length + 1e-12) {
      out.push(lerp(a, b, length === 0 ? 0 : position / length))
      position += spacing
    }
    carried = length - (position - spacing)
  }
  return out
}

/**
 * Adds a path to the context's current path: `moveTo` the first point, `lineTo` the rest, and
 * `closePath` when `closed`. Call `beginPath()` first, then `fill()` or `stroke()`.
 * Also works with a `Path2D`.
 *
 * @example
 * context.beginPath()
 * geometry.tracePath(context, triangle, true)
 * context.fill()
 */
export function tracePath(context: CanvasPath, path: Path, closed = false) {
  const [first, ...rest] = path
  if (!first) return
  context.moveTo(first[0], first[1])
  for (const [x, y] of rest) context.lineTo(x, y)
  if (closed) context.closePath()
}

const onCircle = (center: Vec2, radius: number, angle: number): Point => [
  center[0] + Math.cos(angle) * radius,
  center[1] + Math.sin(angle) * radius,
]

function catmullRomSpan(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, u: number): [point: Point, tangent: Point] {
  const knot = (a: Vec2, b: Vec2) => Math.max(Math.sqrt(distance(a, b)), 1e-6)
  const t1 = knot(p0, p1)
  const t2 = t1 + knot(p1, p2)
  const t3 = t2 + knot(p2, p3)
  const t = t1 + (t2 - t1) * u
  const a1 = lerp(p0, p1, t / t1)
  const a2 = lerp(p1, p2, (t - t1) / (t2 - t1))
  const a3 = lerp(p2, p3, (t - t2) / (t3 - t2))
  const b1 = lerp(a1, a2, t / t2)
  const b2 = lerp(a2, a3, (t - t1) / (t3 - t1))
  const point = lerp(b1, b2, (t - t1) / (t2 - t1))
  const da1 = scale(sub(p1, p0), 1 / t1)
  const da2 = scale(sub(p2, p1), 1 / (t2 - t1))
  const da3 = scale(sub(p3, p2), 1 / (t3 - t2))
  const db1 = add(scale(sub(a2, a1), 1 / t2), lerp(da1, da2, t / t2))
  const db2 = add(scale(sub(a3, a2), 1 / (t3 - t1)), lerp(da2, da3, (t - t1) / (t3 - t1)))
  const dPoint = add(scale(sub(b2, b1), 1 / (t2 - t1)), lerp(db1, db2, (t - t1) / (t2 - t1)))
  return [point, scale(dPoint, t2 - t1)]
}

const checkSpacing = (spacing: number) => {
  if (!(spacing > 0)) throw new Error("[canvascraft] spacing must be above 0")
}

const isRingList = (shape: Path | readonly Path[]): shape is readonly Path[] => Array.isArray(shape[0]?.[0])

const samePoint = (a: Vec2, b: Vec2) => a[0] === b[0] && a[1] === b[1]

function clipPolylines(lines: readonly Path[], clip: (p: Vec2, q: Vec2) => [Point, Point] | null): Point[][] {
  const out: Point[][] = []
  for (const line of lines) {
    let current: Point[] = []
    const flush = () => {
      if (current.length >= 2) out.push(current)
      current = []
    }
    for (let i = 1; i < line.length; i++) {
      const p = line[i - 1]!
      const q = line[i]!
      const clipped = clip(p, q)
      if (!clipped) {
        flush()
        continue
      }
      const [a, b] = clipped
      const last = current.at(-1)
      if (!last || !samePoint(last, a)) {
        flush()
        current.push(a)
      }
      current.push(b)
      if (!samePoint(b, q)) flush()
    }
    flush()
  }
  return out
}

/** The part of segment p→q inside `box` (Liang–Barsky), or null. End points inside are returned unchanged. */
function clipSegmentToBox(p: Vec2, q: Vec2, box: Box): [Point, Point] | null {
  const [[minX, minY], [maxX, maxY]] = box
  const dx = q[0] - p[0]
  const dy = q[1] - p[1]
  let t0 = 0
  let t1 = 1
  const checks: [number, number][] = [
    [-dx, p[0] - minX],
    [dx, maxX - p[0]],
    [-dy, p[1] - minY],
    [dy, maxY - p[1]],
  ]
  for (const [pk, qk] of checks) {
    if (pk === 0) {
      if (qk < 0) return null
      continue
    }
    const r = qk / pk
    if (pk < 0) {
      if (r > t1) return null
      t0 = Math.max(t0, r)
    } else {
      if (r < t0) return null
      t1 = Math.min(t1, r)
    }
  }
  return segmentPart(p, q, t0, t1)
}

/** The part of segment p→q inside a circle, or null. */
function clipSegmentToCircle(p: Vec2, q: Vec2, center: Vec2, radius: number): [Point, Point] | null {
  const d = sub(q, p)
  const f = sub(p, center)
  const a = dot(d, d)
  const c = dot(f, f) - radius * radius
  if (a === 0) return c <= 0 ? segmentPart(p, q, 0, 1) : null
  const b = 2 * dot(f, d)
  const discriminant = b * b - 4 * a * c
  if (discriminant < 0) return null
  const root = Math.sqrt(discriminant)
  const t0 = Math.max(0, (-b - root) / (2 * a))
  const t1 = Math.min(1, (-b + root) / (2 * a))
  return t0 > t1 ? null : segmentPart(p, q, t0, t1)
}

const segmentPart = (p: Vec2, q: Vec2, t0: number, t1: number): [Point, Point] => [
  t0 === 0 ? [p[0], p[1]] : lerp(p, q, t0),
  t1 === 1 ? [q[0], q[1]] : lerp(p, q, t1),
]
