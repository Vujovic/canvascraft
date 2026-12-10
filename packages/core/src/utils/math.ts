/** Limits `value` to `[min, max]`, 0 to 1 by default: `clamp(1.5) === 1`. */
export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

/** Modulo that stays positive for a positive `b`: `mod(-1, 4) === 3`, where `-1 % 4 === -1`. */
export const mod = (a: number, b: number) => ((a % b) + b) % b

/** Wraps `value` into `[min, max)`, for example angles: `wrap(370, 0, 360) === 10`. */
export const wrap = (value: number, min: number, max: number) => (min === max ? min : min + mod(value - min, max - min))

/** The fractional part, always in `[0, 1)`: `fract(1.25) === 0.25`, `fract(-0.25) === 0.75`. */
export const fract = (x: number) => x - Math.floor(x)

/** Linear interpolation from `a` (t = 0) to `b` (t = 1). `t` outside 0..1 extrapolates. */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * Interpolates between two angles in radians the short way round: from 350° to 10°, it goes through 0°,
 * not back through 180°. `lerpAngle(0, Math.PI / 2, 0.5) === Math.PI / 4`.
 */
export const lerpAngle = (a: number, b: number, t: number) => {
  const delta = wrap(b - a, -Math.PI, Math.PI)
  return a + delta * t
}

/** The inverse of `lerp`: where `value` sits between `a` and `b`, as 0..1. Returns 0 when `a === b`. */
export const inverseLerp = (a: number, b: number, value: number) => (a === b ? 0 : (value - a) / (b - a))

/**
 * Maps `value` from one range to another: `mapRange(5, 0, 10, 100, 200) === 150`.
 * With `clamped`, the result stays within the output range.
 */
export const mapRange = (
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  clamped = false,
) => {
  const t = inverseLerp(inMin, inMax, value)
  return lerp(outMin, outMax, clamped ? clamp(t) : t)
}

/** Smooth Hermite step from 0 (at `edge0`) to 1 (at `edge1`), like GLSL's `smoothstep`. */
export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** A writable number array with the same length as `T`, so tuples stay tuples. */
export type NumbersLike<T extends readonly number[]> = { -readonly [K in keyof T]: number }

const zipWith = <T extends readonly number[]>(a: T, b: T, fn: (x: number, y: number) => number) => {
  if (a.length !== b.length) throw new Error("[canvascraft] Arrays must have the same length")
  return a.map((x, i) => fn(x, b[i]!)) as NumbersLike<T>
}

/** `lerp` per component: `lerpArray([0, 0], [10, 20], 0.5)` gives `[5, 10]`. */
export const lerpArray = <T extends readonly number[]>(a: T, b: T, t: number) => zipWith(a, b, (x, y) => lerp(x, y, t))

/**
 * Interpolates through keyframes, with `t` from 0 (first frame) to 1 (last frame), clamped.
 * Frames are all numbers or all same-length arrays: `lerpFrames([0, 10, 0], 0.25) === 5`.
 */
export function lerpFrames(frames: readonly number[], t: number): number
export function lerpFrames<T extends readonly number[]>(frames: readonly T[], t: number): NumbersLike<T>
export function lerpFrames(frames: readonly (number | readonly number[])[], t: number): number | number[] {
  if (frames.length === 0) throw new Error("[canvascraft] lerpFrames() needs at least one frame")
  const last = frames.length - 1
  const position = clamp(t) * last
  const index = Math.floor(position)
  const a = frames[index]!
  const b = frames[Math.min(index + 1, last)]!
  const f = position - index
  if (typeof a === "number" && typeof b === "number") return lerp(a, b, f)
  if (typeof a !== "number" && typeof b !== "number") return lerpArray(a, b, f)
  throw new Error("[canvascraft] lerpFrames() frames must be all numbers or all arrays")
}

/** Goes 0 → 1 → 0 as `t` goes 0 → 0.5 → 1, and repeats. Pass `playhead` for a seamless loop. */
export const pingPong = (t: number) => 1 - Math.abs(1 - 2 * fract(t))

/**
 * Frame-rate independent smoothing toward `target`. Higher `lambda` is faster.
 * Use it each frame with `deltaTime`: `x = damp(x, target, 8, deltaTime)`.
 */
export const damp = (current: number, target: number, lambda: number, deltaTime: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * deltaTime))

/** `damp` per component. */
export const dampArray = <T extends readonly number[]>(a: T, b: T, lambda: number, deltaTime: number) =>
  zipWith(a, b, (x, y) => damp(x, y, lambda, deltaTime))

/** `count` evenly spaced values from 0 to 1. With `endpoint`, the last one is exactly 1. */
export const linspace = (count: number, endpoint = false) =>
  Array.from({ length: count }, (_, i) => (endpoint ? (count <= 1 ? 0 : i / (count - 1)) : i / count))

/** Degrees to radians: `degToRad(180) === Math.PI`. */
export const degToRad = (degrees: number) => (degrees * Math.PI) / 180

/** Radians to degrees: `radToDeg(Math.PI) === 180`. */
export const radToDeg = (radians: number) => (radians * 180) / Math.PI

/**
 * Rounds a coordinate to the nearest real pixel, so straight edges land on pixel boundaries and shapes
 * that share an edge leave no hairline seam. Pass the sketch's scale for that axis:
 * `snapToPixel(x, props.scaleX)`. With a scale of 2, `snapToPixel(1.3, 2) === 1.5`.
 */
export const snapToPixel = (value: number, scale: number) => Math.round(value * scale) / scale
