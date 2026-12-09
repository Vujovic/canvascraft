import { coerceParam, defaultValues, type ParamSchema } from "./params"
import type { ParamStore } from "./store"

/** Where `persistParams` keeps values. `sessionStorage` and `localStorage` both fit. */
export type ParamStorage = Pick<Storage, "getItem" | "setItem">

type Saved = Record<string, { value: unknown; default: unknown }>

/**
 * Loads a store's saved values from `storage`, then saves them again on every change. Each value is saved with the
 * default it had, so a default changed in the code wins over an old saved value. Saved keys the schema no longer has,
 * and values that no longer fit, are skipped. Storage errors are ignored. Returns a function that stops saving.
 *
 * @example
 * const stop = persistParams(manager.params, "canvascraft:params:grid")
 */
export function persistParams<S extends ParamSchema>(
  store: ParamStore<S>,
  key: string,
  storage: ParamStorage = sessionStorage,
): () => void {
  const defaults: Record<string, unknown> = defaultValues(store.schema)

  const restored = Object.entries(load(storage, key)).filter(([name, saved]) => {
    const p = store.schema[name]
    return p !== undefined && isSame(saved.default, defaults[name]) && fits(() => coerceParam(p, saved.value, name))
  })
  store.set(Object.fromEntries(restored.map(([name, saved]) => [name, saved.value])) as Partial<typeof store.values>)

  return store.subscribe((values) => {
    const saved: Saved = {}
    for (const [name, value] of Object.entries(values)) saved[name] = { value, default: defaults[name] }
    fits(() => storage.setItem(key, JSON.stringify(saved)))
  })
}

const load = (storage: ParamStorage, key: string): Saved => {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(key) ?? "{}")
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? (parsed as Saved) : {}
  } catch {
    return {}
  }
}

const fits = (run: () => unknown) => {
  try {
    run()
    return true
  } catch {
    return false
  }
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
