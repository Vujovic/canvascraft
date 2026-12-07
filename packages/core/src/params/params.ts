import { parse } from "../utils/color"
import { clamp } from "../utils/math"

// Param types

/** Options every param takes. */
export interface ParamOptions {
  /** The name shown in a panel. Default: the param's key. */
  label?: string
  /** Run the sketch's setup again when this param changes, instead of only rendering. Default: `false`. */
  reload?: boolean
}

/** Limits for number-like params. */
export interface RangeOptions extends ParamOptions {
  /** Smallest allowed value; larger values are clamped. */
  min?: number
  /** Largest allowed value; smaller values are clamped. */
  max?: number
  /** Step for sliders. Values aren't snapped to it. */
  step?: number
}

/** A decimal number. */
export interface NumberParam extends RangeOptions {
  kind: "number"
  value: number
}

/** A whole number. Values are rounded. */
export interface IntParam extends RangeOptions {
  kind: "int"
  value: number
}

/** On or off. */
export interface BooleanParam extends ParamOptions {
  kind: "boolean"
  value: boolean
}

/** Any CSS colour string. */
export interface ColorParam extends ParamOptions {
  kind: "color"
  value: string
}

/** One of a fixed list of options. */
export interface SelectParam<O extends string | number = string | number> extends ParamOptions {
  kind: "select"
  value: O
  options: readonly O[]
}

/** A whole-number seed for `createRandom`. Reloads by default. */
export interface SeedParam extends ParamOptions {
  kind: "seed"
  value: number
}

/** A 2D point; `min` and `max` apply to both coordinates. */
export interface Vec2Param extends RangeOptions {
  kind: "vec2"
  value: [x: number, y: number]
}

/** Free text. */
export interface TextParam extends ParamOptions {
  kind: "text"
  value: string
  /** Show a multi-line field in a panel. Default: `false`. */
  multiline?: boolean
}

/** The schema of a sketch without params. */
export type NoParams = Record<never, never>

/** Any param. */
export type Param = NumberParam | IntParam | BooleanParam | ColorParam | SelectParam | SeedParam | Vec2Param | TextParam

/**
 * A sketch's params, by name.
 *
 * @example
 * const schema = { count: param.int(12, { min: 2 }), color: param.color("tomato") } satisfies ParamSchema
 */
export type ParamSchema = Record<string, Param>

/**
 * The values a schema describes, as `props.params` holds them.
 *
 * @example
 * type Values = ParamValues<{ count: IntParam; shape: SelectParam<"dot" | "line"> }>
 * // { count: number; shape: "dot" | "line" }
 */
export type ParamValues<S extends ParamSchema> = { -readonly [K in keyof S]: S[K]["value"] }

// Builders

/**
 * Builders for a sketch's params. Each takes the starting value first, then options.
 *
 * @example
 * const params = {
 *   seed: param.seed(1),
 *   count: param.int(12, { min: 2, max: 40, reload: true }),
 *   jitter: param.number(0.3, { min: 0, max: 1, step: 0.01 }),
 *   shape: param.select("circle", ["circle", "square"]),
 * }
 */
export const param = {
  /** A decimal number, clamped to `min` and `max`. */
  number: (value: number, options: RangeOptions = {}): NumberParam => checked({ ...options, kind: "number", value }),

  /** A whole number, rounded and clamped to `min` and `max`. */
  int: (value: number, options: RangeOptions = {}): IntParam => checked({ ...options, kind: "int", value }),

  /** On or off. */
  boolean: (value: boolean, options: ParamOptions = {}): BooleanParam =>
    checked({ ...options, kind: "boolean", value }),

  /** Any CSS colour string, like `"#e63946"` or `"oklch(0.7 0.1 200)"`. */
  color: (value: string, options: ParamOptions = {}): ColorParam => checked({ ...options, kind: "color", value }),

  /** One of `options`; the value's type is the union of the options. */
  select: <const O extends string | number>(
    value: NoInfer<O>,
    options: readonly O[],
    rest: ParamOptions = {},
  ): SelectParam<O> => checked({ ...rest, kind: "select", value, options }),

  /** A whole-number seed. Reloads by default, since setup usually builds from it. Default: a random seed. */
  seed: (value = Math.floor(Math.random() * 1_000_000), options: ParamOptions = {}): SeedParam =>
    checked({ reload: true, ...options, kind: "seed", value }),

  /** A 2D point. */
  vec2: (value: readonly [x: number, y: number], options: RangeOptions = {}): Vec2Param =>
    checked({ ...options, kind: "vec2", value: [value[0], value[1]] }),

  /** Free text. */
  text: (value: string, options: ParamOptions & { multiline?: boolean } = {}): TextParam =>
    checked({ ...options, kind: "text", value }),
}

// Values
// Internal: the params store uses these to start from defaults and to check every value it is given.

/** A copy of every param's starting value. */
export function defaultValues<S extends ParamSchema>(schema: S): ParamValues<S> {
  const values: Record<string, unknown> = {}
  for (const [key, p] of Object.entries(schema)) values[key] = p.kind === "vec2" ? [...p.value] : p.value
  return values as ParamValues<S>
}

/** Checks `input` against a param and returns it cleaned up: clamped, rounded or copied. Throws if it doesn't fit. */
export function coerceParam(p: Param, input: unknown, key = p.label ?? p.kind): unknown {
  const fail = (expected: string): never => {
    throw new Error(`[canvascraft] Param "${key}" needs ${expected}, got ${JSON.stringify(input)}`)
  }
  const range = (n: unknown, round: boolean) => {
    if (typeof n !== "number" || !Number.isFinite(n)) return fail("a finite number")
    const value = round ? Math.round(n) : n
    return "min" in p || "max" in p ? clamp(value, p.min ?? -Infinity, p.max ?? Infinity) : value
  }

  switch (p.kind) {
    case "number":
      return range(input, false)
    case "int":
    case "seed":
      return range(input, true)
    case "boolean":
      return typeof input === "boolean" ? input : fail("true or false")
    case "color":
      if (typeof input !== "string") return fail("a colour string")
      try {
        parse(input)
      } catch {
        return fail("a CSS colour")
      }
      return input
    case "select":
      return p.options.includes(input as never) ? input : fail(`one of ${JSON.stringify(p.options)}`)
    case "vec2":
      if (!Array.isArray(input) || input.length !== 2) return fail("an [x, y] pair")
      return [range(input[0], false), range(input[1], false)]
    case "text":
      return typeof input === "string" ? input : fail("a string")
  }
}

const checked = <P extends Param>(p: P): P => {
  if ("min" in p && "max" in p && p.min !== undefined && p.max !== undefined && p.min > p.max) {
    throw new Error(`[canvascraft] Param min (${p.min}) is larger than max (${p.max})`)
  }
  return { ...p, value: coerceParam(p, p.value, p.label ?? `${p.kind} param`) as P["value"] }
}
