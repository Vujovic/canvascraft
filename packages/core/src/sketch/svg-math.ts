/** A point as `[x, y]`. */
export type Point = [x: number, y: number]

/** A 2D transform as `[a, b, c, d, e, f]`, like `DOMMatrix`. */
export type Matrix = [a: number, b: number, c: number, d: number, e: number, f: number]

/** The transform that changes nothing. */
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]

/** Combines two transforms like canvas `transform()` does: the second one applies to points first. */
export const multiply = ([a, b, c, d, e, f]: Matrix, [A, B, C, D, E, F]: Matrix): Matrix => [
  a * A + c * B,
  b * A + d * B,
  a * C + c * D,
  b * C + d * D,
  a * E + c * F + e,
  b * E + d * F + f,
]

/** Moves the point `x`, `y` by the transform. */
export const apply = ([a, b, c, d, e, f]: Matrix, x: number, y: number): Point => [a * x + c * y + e, b * x + d * y + f]

/** How much the transform scales areas. */
export const determinant = ([a, b, c, d]: Matrix) => a * d - b * c

/** The transform that undoes `m`. */
export const invert = (m: Matrix): Matrix => {
  const [a, b, c, d, e, f] = m
  const det = determinant(m) || 1
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]
}

/** Reads a `DOMMatrix2DInit`, like the one `Path2D.addPath` takes. */
export const toMatrix = (init: DOMMatrix2DInit): Matrix => [
  init.a ?? init.m11 ?? 1,
  init.b ?? init.m12 ?? 0,
  init.c ?? init.m21 ?? 0,
  init.d ?? init.m22 ?? 1,
  init.e ?? init.m41 ?? 0,
  init.f ?? init.m42 ?? 0,
]

/** A number for SVG output, rounded to 3 decimals. */
export const num = (n: number) => String(Math.round(n * 1000) / 1000)

/** A point for SVG path data. */
export const fmt = ([x, y]: Point) => `${num(x)} ${num(y)}`
