// 2D vectors as plain tuples. Import as a namespace: `vec2.add(a, b)`.
// Inputs are read-only and every function returns a new vector, so nothing is changed in place.

/** A 2D point or direction: `[x, y]`. */
export type Vec2 = readonly [x: number, y: number]

// Arithmetic

/** `a + b`: `add([1, 2], [3, 4])` gives `[4, 6]`. */
export const add = (a: Vec2, b: Vec2): [number, number] => [a[0] + b[0], a[1] + b[1]]

/** `a - b`, the vector pointing from `b` to `a`. */
export const sub = (a: Vec2, b: Vec2): [number, number] => [a[0] - b[0], a[1] - b[1]]

/** Multiplies both components by `s`: `scale([1, 2], 3)` gives `[3, 6]`. */
export const scale = (v: Vec2, s: number): [number, number] => [v[0] * s, v[1] * s]

/** Linear interpolation from `a` (t = 0) to `b` (t = 1). */
export const lerp = (a: Vec2, b: Vec2, t: number): [number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]

// Products and lengths

/** Dot product: positive when `a` and `b` point the same way, 0 when perpendicular. */
export const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1]

/** 2D cross product: positive when `b` is counter-clockwise from `a` (with y up), negative when clockwise. */
export const cross = (a: Vec2, b: Vec2) => a[0] * b[1] - a[1] * b[0]

/** The length of `v`. */
export const length = (v: Vec2) => Math.hypot(v[0], v[1])

/** The distance between two points. */
export const distance = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1])

/** `v` scaled to length 1. A zero vector stays `[0, 0]`. */
export const normalize = (v: Vec2): [number, number] => {
  const len = length(v)
  return len === 0 ? [0, 0] : [v[0] / len, v[1] / len]
}

// Angles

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

// Comparison

/** Whether `a` and `b` are within `epsilon` of each other on both axes. */
export const equals = (a: Vec2, b: Vec2, epsilon = 1e-9) =>
  Math.abs(a[0] - b[0]) <= epsilon && Math.abs(a[1] - b[1]) <= epsilon
