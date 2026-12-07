/**
 * An easing function: takes progress `t` from 0 to 1 and returns eased progress, 0 at the start and 1 at the end.
 * Combine with `lerp`: `lerp(a, b, easeInOutCubic(playhead))`.
 */
export type Easing = (t: number) => number

/** No easing: returns `t` unchanged. */
export const linear: Easing = (t) => t

// Power curves: quad (2), cubic (3), quart (4), quint (5). Higher powers start or stop more sharply.

/** Starts slow, speeds up (t²). */
export const easeInQuad: Easing = (t) => t * t
/** Starts fast, slows down. */
export const easeOutQuad: Easing = (t) => 1 - (1 - t) ** 2
/** Slow at both ends, fastest in the middle. */
export const easeInOutQuad: Easing = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)

/** Starts slow, speeds up (t³). */
export const easeInCubic: Easing = (t) => t ** 3
/** Starts fast, slows down. */
export const easeOutCubic: Easing = (t) => 1 - (1 - t) ** 3
/** Slow at both ends, fastest in the middle. A good default for loops. */
export const easeInOutCubic: Easing = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

/** Starts slow, speeds up (t⁴). */
export const easeInQuart: Easing = (t) => t ** 4
/** Starts fast, slows down. */
export const easeOutQuart: Easing = (t) => 1 - (1 - t) ** 4
/** Slow at both ends, fastest in the middle. */
export const easeInOutQuart: Easing = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)

/** Starts slow, speeds up (t⁵). */
export const easeInQuint: Easing = (t) => t ** 5
/** Starts fast, slows down. */
export const easeOutQuint: Easing = (t) => 1 - (1 - t) ** 5
/** Slow at both ends, fastest in the middle. */
export const easeInOutQuint: Easing = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2)

// Smooth curves

/** Gentle start, based on a quarter cosine. */
export const easeInSine: Easing = (t) => 1 - Math.cos((t * Math.PI) / 2)
/** Gentle stop, based on a quarter sine. */
export const easeOutSine: Easing = (t) => Math.sin((t * Math.PI) / 2)
/** Gentle at both ends, a half cosine. The softest in-out curve. */
export const easeInOutSine: Easing = (t) => -(Math.cos(Math.PI * t) - 1) / 2

/** Very slow start, then a sharp rise (exponential). */
export const easeInExpo: Easing = (t) => (t === 0 ? 0 : 2 ** (10 * t - 10))
/** Sharp start, then a long, slow settle. */
export const easeOutExpo: Easing = (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t))
/** Very slow at both ends with a sharp middle. */
export const easeInOutExpo: Easing = (t) =>
  t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2

/** Slow start along a quarter circle. */
export const easeInCirc: Easing = (t) => 1 - Math.sqrt(1 - t * t)
/** Fast start along a quarter circle. */
export const easeOutCirc: Easing = (t) => Math.sqrt(1 - (t - 1) ** 2)
/** Slow at both ends along two quarter circles. */
export const easeInOutCirc: Easing = (t) =>
  t < 0.5 ? (1 - Math.sqrt(1 - (2 * t) ** 2)) / 2 : (Math.sqrt(1 - (-2 * t + 2) ** 2) + 1) / 2

// Overshooting curves: these go slightly outside 0..1 before settling.

const BACK = 1.70158
const BACK_IN_OUT = BACK * 1.525

/** Pulls back below 0 first, then shoots to 1. */
export const easeInBack: Easing = (t) => (BACK + 1) * t ** 3 - BACK * t * t
/** Overshoots past 1, then settles back. */
export const easeOutBack: Easing = (t) => 1 + (BACK + 1) * (t - 1) ** 3 + BACK * (t - 1) ** 2
/** Pulls back at the start and overshoots at the end. */
export const easeInOutBack: Easing = (t) =>
  t < 0.5
    ? ((2 * t) ** 2 * ((BACK_IN_OUT + 1) * 2 * t - BACK_IN_OUT)) / 2
    : ((2 * t - 2) ** 2 * ((BACK_IN_OUT + 1) * (2 * t - 2) + BACK_IN_OUT) + 2) / 2
