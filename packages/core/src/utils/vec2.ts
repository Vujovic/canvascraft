/** A 2D point or direction: `[x, y]`. */
export type Vec2 = readonly [x: number, y: number]

/** `a + b`: `add([1, 2], [3, 4])` gives `[4, 6]`. */
export const add = (a: Vec2, b: Vec2): [number, number] => [a[0] + b[0], a[1] + b[1]]

/** `a - b`, the vector pointing from `b` to `a`. */
export const sub = (a: Vec2, b: Vec2): [number, number] => [a[0] - b[0], a[1] - b[1]]

/** Multiplies both components by `s`: `scale([1, 2], 3)` gives `[3, 6]`. */
export const scale = (v: Vec2, s: number): [number, number] => [v[0] * s, v[1] * s]

/** Divides both components by `s`: `div([4, 6], 2)` gives `[2, 3]`. */
export const div = (v: Vec2, s: number): [number, number] => [v[0] / s, v[1] / s]

/** Linear interpolation from `a` (t = 0) to `b` (t = 1). */
export const lerp = (a: Vec2, b: Vec2, t: number): [number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]

/** Dot product: positive when `a` and `b` point the same way, 0 when perpendicular. */
export const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1]

/** 2D cross product: positive when `b` is counter-clockwise from `a` (with y up), negative when clockwise. */
export const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0]

/** The length of `v`. */
export const length = (v: Vec2) => Math.hypot(v[0], v[1])

/**
 * The squared length of `v`: `lengthSq([3, 4]) === 25`. Skips the square root, so it's faster
 * when you only compare lengths: `lengthSq(v) < r * r`.
 */
export const lengthSq = (v: Vec2) => v[0] * v[0] + v[1] * v[1]

/** The distance between two points. */
export const distance = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1])

/**
 * The squared distance between two points: `distanceSq([0, 0], [3, 4]) === 25`. Faster than `distance`
 * for "closer than r" checks: `distanceSq(a, b) < r * r`.
 */
export const distanceSq = (a: Vec2, b: Vec2) => {
  const dx = a[0] - b[0]
  const dy = a[1] - b[1]
  return dx * dx + dy * dy
}

/** `v` scaled to length 1. A zero vector stays `[0, 0]`. */
export const normalize = (v: Vec2): [number, number] => {
  const len = length(v)
  return len === 0 ? [0, 0] : [v[0] / len, v[1] / len]
}

/** `v` with the same direction and a new length: `setLength([3, 4], 10)` gives `[6, 8]`. A zero vector stays `[0, 0]`. */
export const setLength = (v: Vec2, length: number) => scale(normalize(v), length)

/**
 * `v` shortened to at most `max`, shorter vectors are returned as they are: `limit([30, 40], 5)` gives `[3, 4]`.
 * Handy for capping a particle's speed or a steering force.
 */
export const limit = (v: Vec2, max: number): [number, number] =>
  lengthSq(v) > max * max ? setLength(v, max) : [v[0], v[1]]

/** The angle of `v` in radians, from the positive x axis: `angle([0, 1]) === Math.PI / 2`. */
export const angle = (v: Vec2) => Math.atan2(v[1], v[0])

/** A vector of `length` (1 by default) pointing at `radians`. */
export const fromAngle = (radians: number, length = 1): [number, number] => [
  Math.cos(radians) * length,
  Math.sin(radians) * length,
]

/** Rotates `v` by `radians` around `origin` (the origin by default). */
export const rotate = (v: Vec2, radians: number, origin: Vec2 = [0, 0]): [number, number] => {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  const x = v[0] - origin[0]
  const y = v[1] - origin[1]
  return [origin[0] + x * cos - y * sin, origin[1] + x * sin + y * cos]
}

/** Whether `a` and `b` are within `epsilon` of each other on both axes. */
export const equals = (a: Vec2, b: Vec2, epsilon = 1e-9) =>
  Math.abs(a[0] - b[0]) <= epsilon && Math.abs(a[1] - b[1]) <= epsilon
