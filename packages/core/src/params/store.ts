import { createEmitter } from "../sketch/events"
import { coerceParam, defaultValues } from "./params"

import type { ParamSchema, ParamValues } from "./params"

/** Called after values change, with the keys that changed. */
export type ParamListener<S extends ParamSchema> = (values: Readonly<ParamValues<S>>, changed: (keyof S)[]) => void

/**
 * Holds a sketch's param values. Every change is checked against the schema, and listeners hear about real changes only.
 *
 * @example
 * const params = createParamStore({ count: param.int(12, { min: 2 }) })
 * params.set({ count: 1 }) // clamped to 2
 * params.get("count") // 2
 */
export interface ParamStore<S extends ParamSchema> {
  /** The schema the store was made from. */
  readonly schema: S
  /** The live values. The same object stays in place; read it, change it with `set`. */
  readonly values: Readonly<ParamValues<S>>
  /** One value. */
  get: <K extends keyof S>(key: K) => ParamValues<S>[K]
  /** Changes some values. Checks all of them first, so a bad value changes nothing. Throws on an unknown key. */
  set: (changes: Partial<ParamValues<S>>) => void
  /** Puts values back to their starting value: all of them, or only `keys`. */
  reset: (keys?: readonly (keyof S)[]) => void
  /** Listens for changes. Returns a function that stops listening. */
  subscribe: (listener: ParamListener<S>) => () => void
  /**
   * A plain copy of the values, ready for `JSON.stringify`.
   *
   * @example
   * localStorage.setItem("params", JSON.stringify(manager.params.toJSON()))
   */
  toJSON: () => ParamValues<S>
  /**
   * Sets values from saved JSON (a string or a parsed object). Takes plain values, or a whole `.json` file saved next
   * to an export, which holds `{ time, params }`. Keys the schema doesn't have are skipped, so files saved before a
   * param was removed still load. Throws on a value that doesn't fit.
   *
   * @example
   * manager.params.fromJSON(localStorage.getItem("params") ?? "{}")
   * manager.params.fromJSON(await file.text())
   */
  fromJSON: (json: string | Record<string, unknown>) => void
}

/**
 * Creates a `ParamStore`. Internal: `createSketch` makes one per sketch and exposes it as `manager.params`.
 *
 * @example
 * const params = createParamStore({ on: param.boolean(true) })
 * params.subscribe((values, changed) => console.log(changed)) // ["on"]
 * params.set({ on: false })
 */
export function createParamStore<S extends ParamSchema>(schema: S): ParamStore<S> {
  const values = defaultValues(schema)
  const changes = createEmitter<(keyof S)[]>()

  const apply = (next: Record<string, unknown>) => {
    const checked = Object.entries(next).map(([key, input]) => {
      const p = schema[key]
      if (!p) throw new Error(`[canvascraft] Unknown param "${key}"`)
      return [key, coerceParam(p, input, key)] as const
    })

    const changed: (keyof S)[] = []
    for (const [key, value] of checked) {
      if (isSame(values[key], value)) continue
      ;(values as Record<string, unknown>)[key] = value
      changed.push(key)
    }
    if (changed.length > 0) changes.emit(changed)
  }

  return {
    schema,
    values,
    get: (key) => values[key],
    set: (next) => apply(next),
    reset: (keys = Object.keys(schema)) => {
      const defaults = defaultValues(schema)
      apply(Object.fromEntries(keys.map((key) => [key, defaults[key]])))
    },
    subscribe: (listener) => changes.subscribe((changed) => listener(values, changed)),
    toJSON: () => structuredClone(values),
    fromJSON: (json) => {
      const parsed: unknown = typeof json === "string" ? JSON.parse(json) : json
      if (!isObject(parsed)) {
        throw new Error("[canvascraft] Params JSON must be an object")
      }
      const saved = isExportFile(parsed, schema) ? parsed.params : parsed
      const known = Object.entries(saved).filter(([key]) => Object.hasOwn(schema, key))
      apply(Object.fromEntries(known))
    },
  }
}

const isSame = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => x === b[i]) : a === b

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isExportFile = (parsed: object, schema: ParamSchema): parsed is { params: Record<string, unknown> } =>
  !Object.hasOwn(schema, "params") && "params" in parsed && isObject(parsed.params)
