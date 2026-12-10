import type { ParamHistory } from "../params/history"
import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType, HotkeyAction, HotkeyMap, RecordOptions } from "./types"

const active: object[] = []

const deactivate = (id: object) => {
  const index = active.indexOf(id)
  if (index !== -1) active.splice(index, 1)
}

const activate = (id: object) => {
  deactivate(id)
  active.push(id)
}

const nonTextInputs = ["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]

const isTextEntry = (element: HTMLElement) =>
  element.isContentEditable ||
  element instanceof HTMLTextAreaElement ||
  (element instanceof HTMLInputElement && !nonTextInputs.includes(element.type))

const isControl = (element: HTMLElement) =>
  element instanceof HTMLInputElement ||
  element instanceof HTMLSelectElement ||
  element instanceof HTMLButtonElement ||
  element.tagName === "SUMMARY"

const keepsKey = (target: EventTarget | null, event: KeyboardEvent) => {
  if (!(target instanceof HTMLElement)) return false
  if (isTextEntry(target)) return true
  return isControl(target) && event.key !== "Escape" && !event.ctrlKey && !event.metaKey && !event.altKey
}

const defaults: Record<HotkeyAction, string> = {
  exportFrame: "mod+e",
  record: "mod+shift+e",
  cancelRecording: "escape",
  togglePlay: "space",
  saveState: "mod+s",
  revert: "mod+alt+z",
  undo: "mod+z",
  redo: "mod+shift+z",
}

const modifiers = ["mod", "ctrl", "meta", "alt", "shift"]

/**
 * The keys each action really uses, after `settings.hotkeys` is applied to the defaults. `false` means the action has
 * no key: turned off one by one, or all at once with `hotkeys: false`.
 *
 * @example
 * resolveHotkeys({ togglePlay: "p" }).togglePlay // "p"
 * resolveHotkeys(undefined).exportFrame // "mod+e"
 */
export function resolveHotkeys(hotkeys: boolean | HotkeyMap | undefined): Record<HotkeyAction, string | false> {
  const resolved = { ...defaults } as Record<HotkeyAction, string | false>
  if (hotkeys === false) {
    for (const action of Object.keys(resolved) as HotkeyAction[]) resolved[action] = false
  } else if (typeof hotkeys === "object") {
    for (const [action, combo] of Object.entries(hotkeys)) {
      if (combo !== undefined) resolved[action as HotkeyAction] = combo
    }
  }
  return resolved
}

/**
 * Checks a key combination like `"mod+shift+s"` against a key event. Modifiers must match exactly, so `"mod+s"`
 * doesn't fire on mod+shift+S. The key is compared to `event.key` and to `event.code`, so letters and digits still
 * match when shift or alt changes the character they type.
 *
 * @example
 * matchesHotkey("mod+s", event) // true for ⌘S on Mac and Ctrl+S elsewhere
 */
export function matchesHotkey(combo: string, event: KeyboardEvent): boolean {
  const parts = combo.toLowerCase().split("+")
  const key = parts.pop()
  if (!key) throw new Error(`[canvascraft] Hotkey "${combo}" has no key`)
  for (const part of parts) {
    if (!modifiers.includes(part)) throw new Error(`[canvascraft] Unknown modifier "${part}" in hotkey "${combo}"`)
  }

  const has = (modifier: string) => parts.includes(modifier)
  const mod = event.metaKey || event.ctrlKey
  if (has("mod") ? !mod : has("ctrl") !== event.ctrlKey || has("meta") !== event.metaKey) return false
  if (has("alt") !== event.altKey || has("shift") !== event.shiftKey) return false

  const code = event.code.toLowerCase()
  return event.key.toLowerCase() === key || code === key || code === `key${key}` || code === `digit${key}`
}

/** Keyboard shortcuts for the sketch that was used last. */
export interface Hotkeys {
  /** Listens for keys and makes this sketch the active one. */
  start: () => void
  /** Stops listening. If this sketch was active, the previously active one takes over. */
  stop: () => void
}

/** What the hotkeys call. */
export interface HotkeyActions {
  exportFrame: () => Promise<Blob>
  record: (options?: RecordOptions) => Promise<Blob>
  togglePlay: () => void
  /** Undo, redo, save and revert for the params. */
  history: ParamHistory
  /** Receives what a hotkey's export or recording threw, except a cancelled recording. */
  onError: (error: unknown) => void
}

/**
 * Creates the `Hotkeys`. Internal: only the active sketch (the last one created or clicked) reacts, and never while
 * typing in a field. A focused button, slider, checkbox or select keeps its own plain keys (like space or arrows),
 * but combos with mod or alt, and Escape, still reach the sketch. `settings.hotkeys` turns them off (`false`) or changes single keys (a `HotkeyMap`).
 */
export function createHotkeys<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { exportFrame, record, togglePlay, history, onError }: HotkeyActions,
): Hotkeys {
  const { canvas, props } = state
  const id = {}
  let recordController: AbortController | undefined

  const startRecording = () => {
    recordController = new AbortController()
    console.info("[canvascraft] Recording… (Esc to cancel)")
    record({ signal: recordController.signal })
      .then(() => console.info("[canvascraft] Recording done"))
      .catch((err) =>
        err instanceof DOMException && err.name === "AbortError"
          ? console.info("[canvascraft] Recording cancelled")
          : onError(err),
      )
  }

  const hasParams = () => Object.keys(props.params).length > 0

  const saveState = () => {
    history.save()
    console.info("[canvascraft] Params saved (mod+alt+Z to revert)")
  }

  const actions: Record<HotkeyAction, { when: () => boolean; run: () => void }> = {
    exportFrame: { when: () => true, run: () => void exportFrame().catch(onError) },
    record: { when: () => true, run: startRecording },
    cancelRecording: { when: () => props.recording, run: () => recordController?.abort() },
    togglePlay: { when: () => Boolean(state.settings.animate), run: togglePlay },
    saveState: { when: hasParams, run: saveState },
    revert: { when: hasParams, run: () => void history.revert() },
    undo: { when: hasParams, run: history.undo },
    redo: { when: hasParams, run: history.redo },
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (active.at(-1) !== id || keepsKey(e.target, e)) return

    const keys = resolveHotkeys(state.settings.hotkeys)
    for (const action of Object.keys(actions) as HotkeyAction[]) {
      const combo = keys[action]
      if (combo === false || !matchesHotkey(combo, e) || !actions[action].when()) continue
      e.preventDefault()
      actions[action].run()
      return
    }
  }

  const onPointerDown = () => activate(id)

  return {
    start: () => {
      window.addEventListener("keydown", onKeyDown)
      canvas.addEventListener("pointerdown", onPointerDown)
      activate(id)
    },
    stop: () => {
      window.removeEventListener("keydown", onKeyDown)
      canvas.removeEventListener("pointerdown", onPointerDown)
      deactivate(id)
    },
  }
}
