// Colors as `[r, g, b, a]` tuples with every channel 0..1. Import as a namespace: `color.mix("tomato", "navy", 0.3)`.
// Every function accepts any `ColorInput` and returns a new `Rgba`. Convert back for the canvas with `toCss`.
// Mixing and adjusting happen in OKLab / OKLCH, so steps look even to the eye.

// Types

/** A color as `[r, g, b, a]`, every channel 0..1. Ready for WebGL uniforms; use `toCss` for 2D canvas styles. */
export type Rgba = readonly [r: number, g: number, b: number, a: number]

/** One of the 148 CSS color names, like `"tomato"` or `"rebeccapurple"`. */
export type NamedColor = keyof typeof names

/**
 * Anything the color functions accept: a CSS color string (hex, `rgb()`, `hsl()`, `oklch()` or a name),
 * an `Rgba` tuple, or an `[r, g, b]` tuple (alpha 1). Tuple channels are 0..1.
 */
export type ColorInput =
  NamedColor | (string & Record<never, never>) | Rgba | readonly [r: number, g: number, b: number]

/** A color in HSL: `h` in degrees (0..360), `s` and `l` 0..1, `alpha` 0..1. */
export interface Hsl {
  h: number
  s: number
  l: number
  alpha: number
}

/**
 * A color in OKLCH, a perceptual space: `l` is lightness 0..1, `c` is chroma (0 is grey, about 0.37 is the most
 * vivid sRGB color), `h` is hue in degrees, `alpha` 0..1. Equal steps in `l` look equally lighter for any hue.
 */
export interface Oklch {
  l: number
  c: number
  h: number
  alpha: number
}

// Parsing and output

/** Reads any `ColorInput` into an `Rgba`. Throws on a string it can't read. */
export function parse(input: ColorInput): Rgba {
  if (typeof input !== "string")
    return [clamp01(input[0]), clamp01(input[1]), clamp01(input[2]), clamp01(input[3] ?? 1)]

  const text = input.trim().toLowerCase()
  if (text === "transparent") return [0, 0, 0, 0]
  if (Object.hasOwn(names, text)) return fromNumber(names[text as NamedColor])

  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text)?.[1]
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map((d) => d + d).join("") : hex
    const channel = (i: number) => parseInt(full.slice(i * 2, i * 2 + 2), 16) / 255
    return [channel(0), channel(1), channel(2), full.length === 8 ? channel(3) : 1]
  }

  const fn = /^(rgba?|hsla?|oklch)\((.*)\)$/.exec(text)
  const args = fn?.[2]?.trim().split(/\s*[\s,/]\s*/)
  if (fn && args && (args.length === 3 || args.length === 4)) {
    const [a, b, c, alphaText] = args as [string, string, string, string?]
    const alpha = alphaText === undefined ? 1 : clamp01(readNumber(alphaText, 1))
    const space = fn[1]!
    if (space.startsWith("rgb")) {
      return [clamp01(readNumber(a, 255)), clamp01(readNumber(b, 255)), clamp01(readNumber(c, 255)), alpha]
    }
    if (space.startsWith("hsl")) {
      return fromHsl({ h: readHue(a), s: readNumber(b, 100, true), l: readNumber(c, 100, true), alpha })
    }
    return fromOklch({ l: readNumber(a, 1), c: readNumber(b, 1, false, 0.4), h: readHue(c), alpha })
  }

  throw new Error(`[canvascraft] Can't read the color "${input}"`)
}

/** A CSS color string for `fillStyle` and `strokeStyle`: hex when opaque, `rgba()` otherwise. */
export const toCss = (input: ColorInput) => {
  const [r, g, b, a] = parse(input)
  if (a >= 1) return toHex(input)
  return `rgba(${to255(r)}, ${to255(g)}, ${to255(b)}, ${Math.round(a * 1000) / 1000})`
}

/** A hex string, `#rrggbb`, or `#rrggbbaa` when the color is not fully opaque. */
export const toHex = (input: ColorInput) => {
  const [r, g, b, a] = parse(input)
  const channels = a >= 1 ? [r, g, b] : [r, g, b, a]
  return `#${channels.map((v) => to255(v).toString(16).padStart(2, "0")).join("")}`
}

// Conversions

/** Converts to HSL: `toHsl("red")` gives `{ h: 0, s: 1, l: 0.5, alpha: 1 }`. */
export const toHsl = (input: ColorInput): Hsl => {
  const [r, g, b, alpha] = parse(input)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l, alpha }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: wrapHue(h * 60), s, l, alpha }
}

/** Converts from HSL. `alpha` defaults to 1. */
export const fromHsl = ({ h, s, l, alpha = 1 }: Omit<Hsl, "alpha"> & { alpha?: number }): Rgba => {
  const k = (n: number) => (n + wrapHue(h) / 30) % 12
  const a = clamp01(s) * Math.min(clamp01(l), 1 - clamp01(l))
  const f = (n: number) => clamp01(l) - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return [clamp01(f(0)), clamp01(f(8)), clamp01(f(4)), clamp01(alpha)]
}

/** Converts to OKLCH. Greys get hue 0. */
export const toOklch = (input: ColorInput): Oklch => {
  const [r, g, b, alpha] = parse(input)
  const [l, a, bb] = linearToOklab(toLinear(r), toLinear(g), toLinear(b))
  const c = Math.hypot(a, bb)
  return { l, c, h: c < 1e-6 ? 0 : wrapHue((Math.atan2(bb, a) * 180) / Math.PI), alpha }
}

/** Converts from OKLCH. Colors outside the sRGB range are clamped. `alpha` defaults to 1. */
export const fromOklch = ({ l, c, h, alpha = 1 }: Omit<Oklch, "alpha"> & { alpha?: number }): Rgba => {
  const angle = (h * Math.PI) / 180
  return fromOklab(l, Math.max(0, c) * Math.cos(angle), Math.max(0, c) * Math.sin(angle), alpha)
}

// Mixing

/**
 * Mixes from `a` (t = 0) to `b` (t = 1) in OKLab, so lightness changes evenly.
 * RGB mixing dips dark and grey in the middle: red to lime passes through olive, blue to yellow through grey.
 */
export const mix = (a: ColorInput, b: ColorInput, t = 0.5): Rgba => {
  const [r1, g1, b1, a1] = parse(a)
  const [r2, g2, b2, a2] = parse(b)
  const from = linearToOklab(toLinear(r1), toLinear(g1), toLinear(b1))
  const to = linearToOklab(toLinear(r2), toLinear(g2), toLinear(b2))
  const at = (i: 0 | 1 | 2) => from[i] + (to[i] - from[i]) * t
  return fromOklab(at(0), at(1), at(2), a1 + (a2 - a1) * t)
}

/** A color along evenly spaced `stops`, with `t` from 0 (first) to 1 (last): `gradient(["navy", "tomato", "gold"], playhead)`. */
export const gradient = (stops: readonly ColorInput[], t: number): Rgba => {
  if (stops.length === 0) throw new Error("[canvascraft] gradient() needs at least one color")
  const last = stops.length - 1
  const position = clamp01(t) * last
  const index = Math.min(Math.floor(position), Math.max(0, last - 1))
  return last === 0 ? parse(stops[0]!) : mix(stops[index]!, stops[index + 1]!, position - index)
}

/** `count` colors evenly spread across `stops`, first and last included: a palette from a few anchors. */
export const scale = (stops: readonly ColorInput[], count: number): Rgba[] =>
  Array.from({ length: count }, (_, i) => gradient(stops, count <= 1 ? 0 : i / (count - 1)))

// Adjusting

/**
 * Shifts a color in OKLCH: `adjust(c, { l: 0.1 })` is lighter, `{ c: -0.05 }` is duller, `{ h: 180 }` is the opposite hue.
 * `alpha` is added too. Results are kept in range.
 */
export const adjust = (input: ColorInput, offsets: Partial<Oklch>): Rgba => {
  const { l, c, h, alpha } = toOklch(input)
  return fromOklch({
    l: clamp01(l + (offsets.l ?? 0)),
    c: Math.max(0, c + (offsets.c ?? 0)),
    h: wrapHue(h + (offsets.h ?? 0)),
    alpha: clamp01(alpha + (offsets.alpha ?? 0)),
  })
}

/** The same color with a new alpha: `withAlpha("black", 0.5)`. */
export const withAlpha = (input: ColorInput, alpha: number): Rgba => {
  const [r, g, b] = parse(input)
  return [r, g, b, clamp01(alpha)]
}

// Compositing

/**
 * Paints `foreground` over `background` with `opacity`, the way the canvas would ("source-over" in sRGB).
 * The result is semi-transparent only if both inputs are.
 */
export const blend = (background: ColorInput, foreground: ColorInput, opacity = 1): Rgba => {
  const [br, bg, bb, ba] = parse(background)
  const [fr, fg, fb, fa] = parse(foreground)
  const a = fa * clamp01(opacity)
  const out = a + ba * (1 - a)
  if (out === 0) return [0, 0, 0, 0]
  const over = (f: number, b: number) => (f * a + b * ba * (1 - a)) / out
  return [over(fr, br), over(fg, bg), over(fb, bb), out]
}

// Analysis

/** WCAG relative luminance, 0 (black) to 1 (white). Ignores alpha. */
export const luminance = (input: ColorInput) => {
  const [r, g, b] = parse(input)
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

/** WCAG contrast ratio, 1 to 21. Text needs at least 4.5 against its background, large text 3. */
export const contrastRatio = (a: ColorInput, b: ColorInput) => {
  const [la, lb] = [luminance(a), luminance(b)]
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

// Internals

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const to255 = (v: number) => Math.round(clamp01(v) * 255)
const wrapHue = (h: number) => ((h % 360) + 360) % 360

const fromNumber = (hex: number): [number, number, number, number] => [
  ((hex >> 16) & 255) / 255,
  ((hex >> 8) & 255) / 255,
  (hex & 255) / 255,
  1,
]

/** Reads a CSS number or percentage. `max` is what a plain number is divided by; percentages map 100% to `percentOf`. */
function readNumber(text: string, max: number, plainIsPercent = false, percentOf = 1) {
  const value = parseFloat(text)
  if (Number.isNaN(value)) throw new Error(`[canvascraft] Can't read the color value "${text}"`)
  if (text.endsWith("%")) return (value / 100) * percentOf
  return plainIsPercent ? value / 100 : value / max
}

function readHue(text: string) {
  const value = parseFloat(text)
  if (Number.isNaN(value)) throw new Error(`[canvascraft] Can't read the hue "${text}"`)
  if (text.endsWith("turn")) return value * 360
  if (text.endsWith("grad")) return value * 0.9
  if (text.endsWith("rad")) return (value * 180) / Math.PI
  return value
}

// sRGB transfer curve
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const fromLinear = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

// OKLab, from https://bottosson.github.io/posts/oklab/
function linearToOklab(r: number, g: number, b: number): [l: number, a: number, b: number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab(L: number, a: number, b: number, alpha: number): Rgba {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    clamp01(fromLinear(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    clamp01(fromLinear(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    clamp01(fromLinear(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
    clamp01(alpha),
  ]
}

// Named colors

/** The 148 CSS named colors as `0xrrggbb` numbers. Pass a name straight to any color function instead: `"tomato"`. */
export const names = {
  aliceblue: 0xf0f8ff,
  antiquewhite: 0xfaebd7,
  aqua: 0x00ffff,
  aquamarine: 0x7fffd4,
  azure: 0xf0ffff,
  beige: 0xf5f5dc,
  bisque: 0xffe4c4,
  black: 0x000000,
  blanchedalmond: 0xffebcd,
  blue: 0x0000ff,
  blueviolet: 0x8a2be2,
  brown: 0xa52a2a,
  burlywood: 0xdeb887,
  cadetblue: 0x5f9ea0,
  chartreuse: 0x7fff00,
  chocolate: 0xd2691e,
  coral: 0xff7f50,
  cornflowerblue: 0x6495ed,
  cornsilk: 0xfff8dc,
  crimson: 0xdc143c,
  cyan: 0x00ffff,
  darkblue: 0x00008b,
  darkcyan: 0x008b8b,
  darkgoldenrod: 0xb8860b,
  darkgray: 0xa9a9a9,
  darkgreen: 0x006400,
  darkgrey: 0xa9a9a9,
  darkkhaki: 0xbdb76b,
  darkmagenta: 0x8b008b,
  darkolivegreen: 0x556b2f,
  darkorange: 0xff8c00,
  darkorchid: 0x9932cc,
  darkred: 0x8b0000,
  darksalmon: 0xe9967a,
  darkseagreen: 0x8fbc8f,
  darkslateblue: 0x483d8b,
  darkslategray: 0x2f4f4f,
  darkslategrey: 0x2f4f4f,
  darkturquoise: 0x00ced1,
  darkviolet: 0x9400d3,
  deeppink: 0xff1493,
  deepskyblue: 0x00bfff,
  dimgray: 0x696969,
  dimgrey: 0x696969,
  dodgerblue: 0x1e90ff,
  firebrick: 0xb22222,
  floralwhite: 0xfffaf0,
  forestgreen: 0x228b22,
  fuchsia: 0xff00ff,
  gainsboro: 0xdcdcdc,
  ghostwhite: 0xf8f8ff,
  gold: 0xffd700,
  goldenrod: 0xdaa520,
  gray: 0x808080,
  green: 0x008000,
  greenyellow: 0xadff2f,
  grey: 0x808080,
  honeydew: 0xf0fff0,
  hotpink: 0xff69b4,
  indianred: 0xcd5c5c,
  indigo: 0x4b0082,
  ivory: 0xfffff0,
  khaki: 0xf0e68c,
  lavender: 0xe6e6fa,
  lavenderblush: 0xfff0f5,
  lawngreen: 0x7cfc00,
  lemonchiffon: 0xfffacd,
  lightblue: 0xadd8e6,
  lightcoral: 0xf08080,
  lightcyan: 0xe0ffff,
  lightgoldenrodyellow: 0xfafad2,
  lightgray: 0xd3d3d3,
  lightgreen: 0x90ee90,
  lightgrey: 0xd3d3d3,
  lightpink: 0xffb6c1,
  lightsalmon: 0xffa07a,
  lightseagreen: 0x20b2aa,
  lightskyblue: 0x87cefa,
  lightslategray: 0x778899,
  lightslategrey: 0x778899,
  lightsteelblue: 0xb0c4de,
  lightyellow: 0xffffe0,
  lime: 0x00ff00,
  limegreen: 0x32cd32,
  linen: 0xfaf0e6,
  magenta: 0xff00ff,
  maroon: 0x800000,
  mediumaquamarine: 0x66cdaa,
  mediumblue: 0x0000cd,
  mediumorchid: 0xba55d3,
  mediumpurple: 0x9370db,
  mediumseagreen: 0x3cb371,
  mediumslateblue: 0x7b68ee,
  mediumspringgreen: 0x00fa9a,
  mediumturquoise: 0x48d1cc,
  mediumvioletred: 0xc71585,
  midnightblue: 0x191970,
  mintcream: 0xf5fffa,
  mistyrose: 0xffe4e1,
  moccasin: 0xffe4b5,
  navajowhite: 0xffdead,
  navy: 0x000080,
  oldlace: 0xfdf5e6,
  olive: 0x808000,
  olivedrab: 0x6b8e23,
  orange: 0xffa500,
  orangered: 0xff4500,
  orchid: 0xda70d6,
  palegoldenrod: 0xeee8aa,
  palegreen: 0x98fb98,
  paleturquoise: 0xafeeee,
  palevioletred: 0xdb7093,
  papayawhip: 0xffefd5,
  peachpuff: 0xffdab9,
  peru: 0xcd853f,
  pink: 0xffc0cb,
  plum: 0xdda0dd,
  powderblue: 0xb0e0e6,
  purple: 0x800080,
  rebeccapurple: 0x663399,
  red: 0xff0000,
  rosybrown: 0xbc8f8f,
  royalblue: 0x4169e1,
  saddlebrown: 0x8b4513,
  salmon: 0xfa8072,
  sandybrown: 0xf4a460,
  seagreen: 0x2e8b57,
  seashell: 0xfff5ee,
  sienna: 0xa0522d,
  silver: 0xc0c0c0,
  skyblue: 0x87ceeb,
  slateblue: 0x6a5acd,
  slategray: 0x708090,
  slategrey: 0x708090,
  snow: 0xfffafa,
  springgreen: 0x00ff7f,
  steelblue: 0x4682b4,
  tan: 0xd2b48c,
  teal: 0x008080,
  thistle: 0xd8bfd8,
  tomato: 0xff6347,
  turquoise: 0x40e0d0,
  violet: 0xee82ee,
  wheat: 0xf5deb3,
  white: 0xffffff,
  whitesmoke: 0xf5f5f5,
  yellow: 0xffff00,
  yellowgreen: 0x9acd32,
} as const
