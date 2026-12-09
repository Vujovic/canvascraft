import { createEmitter } from "../sketch/events"
import type { ParamSchema, ParamValues } from "./params"
import type { ParamStorage } from "./persist"
import type { ParamStore } from "./store"

/**
 * Undo and redo for a `ParamStore`. Every change to the store is one step, wherever it comes from.
 *
 * @example
 * const history = createParamHistory(manager.params)
 * manager.params.set({ count: 20 })
 * history.undo() // count is back to what it was
 */
export interface ParamHistory {
  /** Puts back the values from before the last change. Does nothing when there is nothing to undo. */
  undo: () => void
  /** Applies the last undone change again. Does nothing when there is nothing to redo. */
  redo: () => void
  /** `true` when `undo` would change something. */
  readonly canUndo: boolean
  /** `true` when `redo` would change something. A new change clears the redo steps. */
  readonly canRedo: boolean
  /**
   * Starts a group: every change until `end` becomes one step. Calling it while a group is open does nothing.
   *
   * @example
   * slider.onpointerdown = () => history.begin()
   * slider.onpointerup = () => history.end()
   */
  begin: () => void
  /** Closes the group `begin` opened and records it as one step. `undo` and `redo` close it too. */
  end: () => void
  /**
   * Keeps a copy of the current values to come back to with `revert`. Replaces the last saved copy.
   *
   * @example
   * history.save()
   * manager.params.set({ count: 99 })
   * history.revert() // count is back to the saved value
   */
  save: () => void
  /**
   * Sets the values back to the saved copy, as one step you can undo. Does nothing when nothing is saved. Returns
   * `false` when nothing is saved or the saved values no longer fit the params.
   */
  revert: () => boolean
  /** `true` when there is a saved copy to revert to. */
  readonly saved: boolean
  /**
   * Listens for changes to `canUndo`, `canRedo` or `saved`. Returns a function that stops listening.
   *
   * @example
   * history.subscribe(() => (undoButton.disabled = !history.canUndo))
   */
  subscribe: (listener: () => void) => () => void
  /** Stops recording changes. */
  stop: () => void
}

/** Options for `createParamHistory`. */
export interface ParamHistoryOptions {
  /** How many steps to keep; older ones are dropped. Default: `100`. */
  limit?: number
  /**
   * Where `save` also writes its copy, so it outlives the page. Without it the copy is kept in memory only.
   *
   * @example
   * createParamHistory(manager.params, { saveTo: { storage: localStorage, key: "canvascraft:saved:grid" } })
   */
  saveTo?: { storage: ParamStorage; key: string }
}

type Step<S extends ParamSchema> = { before: Partial<ParamValues<S>>; after: Partial<ParamValues<S>> }

/**
 * Creates a `ParamHistory` that records every change to `store`.
 *
 * @example
 * const history = createParamHistory(manager.params, { limit: 50 })
 */
export function createParamHistory<S extends ParamSchema>(
  store: ParamStore<S>,
  { limit = 100, saveTo }: ParamHistoryOptions = {},
): ParamHistory {
  const undos: Step<S>[] = []
  const redos: Step<S>[] = []
  let last = store.toJSON()
  let replaying = false
  let group: Step<S> | undefined
  const changes = createEmitter<void>()
  let saved: string | null = attempt(() => saveTo?.storage.getItem(saveTo.key)) ?? null

  const pick = (values: ParamValues<S>, keys: (keyof S)[]) =>
    Object.fromEntries(keys.map((key) => [key, values[key]])) as Partial<ParamValues<S>>

  const stop = store.subscribe((_, changed) => {
    const now = store.toJSON()
    const before = pick(last, changed)
    const after = pick(now, changed)
    last = now
    if (replaying) return
    if (group) group = { before: { ...before, ...group.before }, after: { ...group.after, ...after } }
    else record({ before, after })
  })

  const record = (step: Step<S>) => {
    undos.push(step)
    if (undos.length > limit) undos.shift()
    redos.length = 0
    changes.emit()
  }

  const end = () => {
    const step = group
    group = undefined
    if (step && Object.keys(step.after).some((key) => !isSame(step.before[key], step.after[key]))) record(step)
  }

  const replay = (from: Step<S>[], to: Step<S>[], side: keyof Step<S>) => {
    end()
    const step = from.pop()
    if (!step) return
    replaying = true
    try {
      store.set(step[side])
    } finally {
      replaying = false
    }
    to.push(step)
    changes.emit()
  }

  return {
    undo: () => replay(undos, redos, "before"),
    redo: () => replay(redos, undos, "after"),
    get canUndo() {
      return undos.length > 0
    },
    get canRedo() {
      return redos.length > 0
    },
    save: () => {
      const copy = JSON.stringify(store.toJSON())
      saved = copy
      attempt(() => saveTo?.storage.setItem(saveTo.key, copy))
      changes.emit()
    },
    revert: () => {
      if (saved === null) return false
      end()
      const copy = saved
      return (
        attempt(() => {
          store.fromJSON(copy)
          return true
        }) ?? false
      )
    },
    get saved() {
      return saved !== null
    },
    begin: () => {
      group ??= { before: {}, after: {} }
    },
    end,
    subscribe: (listener) => changes.subscribe(listener),
    stop,
  }
}

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

const attempt = <T>(run: () => T): T | undefined => {
  try {
    return run()
  } catch {
    return undefined
  }
}
