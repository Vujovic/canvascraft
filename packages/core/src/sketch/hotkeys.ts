import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType, HotkeyAction, HotkeyMap, RecordOptions } from "./types"

// Active sketch
// Shared by every sketch on the page: the last entry is the one that gets the keys.

const active: object[] = []

const deactivate = (id: object) => {
  const index = active.indexOf(id)
  if (index !== -1) active.splice(index, 1)
}

const activate = (id: object) => {
  deactivate(id)
  active.push(id)
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))

// Key combinations

const defaults: Record<HotkeyAction, string> = {
  exportFrame: "mod+s",
  record: "mod+shift+s",
  cancelRecording: "escape",
  togglePlay: "space",
}

const modifiers = ["mod", "ctrl", "meta", "alt", "shift"]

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

// Hotkeys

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
}

/**
 * Creates the `Hotkeys`. Internal: only the active sketch (the last one created or clicked) reacts, and never while
 * typing in a field. `settings.hotkeys` turns them off (`false`) or changes single keys (a `HotkeyMap`).
 */
export function createHotkeys<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { exportFrame, record, togglePlay }: HotkeyActions,
): Hotkeys {
  const { canvas, props } = state
  const id = {}
  let recordController: AbortController | undefined

  // Actions

  const startRecording = () => {
    recordController = new AbortController()
    console.info("[canvascraft] Recording… (Esc to cancel)")
    record({ signal: recordController.signal })
      .then(() => console.info("[canvascraft] Recording done"))
      .catch((err) =>
        err instanceof DOMException && err.name === "AbortError"
          ? console.info("[canvascraft] Recording cancelled")
          : console.error(err),
      )
  }

  const actions: Record<HotkeyAction, { when: () => boolean; run: () => void }> = {
    exportFrame: { when: () => true, run: () => void exportFrame().catch(console.error) },
    record: { when: () => true, run: startRecording },
    cancelRecording: { when: () => props.recording, run: () => recordController?.abort() },
    togglePlay: { when: () => Boolean(state.settings.animate), run: togglePlay },
  }

  // Keys

  const onKeyDown = (e: KeyboardEvent) => {
    const { hotkeys } = state.settings
    if (active.at(-1) !== id || hotkeys === false || isTyping(e.target)) return

    const overrides: HotkeyMap = typeof hotkeys === "object" ? hotkeys : {}
    for (const action of Object.keys(actions) as HotkeyAction[]) {
      const combo = overrides[action] ?? defaults[action]
      if (combo === false || !matchesHotkey(combo, e) || !actions[action].when()) continue
      e.preventDefault()
      actions[action].run()
      return
    }
  }

  const onPointerDown = () => activate(id)

  // Start and stop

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
