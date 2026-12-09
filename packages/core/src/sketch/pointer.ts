import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType, SketchPointer } from "./types"

/** Keeps `props.pointer` up to date and redraws still sketches that use it. */
export interface Pointer {
  /** Runs `draw` and remembers whether it read `props.pointer`. */
  track: (draw: () => void) => void
  /** Starts listening to pointer events on the canvas. */
  start: () => void
  /** Stops listening again. */
  stop: () => void
}

/**
 * Creates the `Pointer`. Internal: `props.pointer` becomes a getter, so the module knows when a render reads it.
 * `onChange` runs after the pointer changes, but only if the last render read it.
 */
export function createPointer<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  onChange: () => void,
): Pointer {
  const { canvas, props } = state
  const pointer: SketchPointer = { x: 0, y: 0, inside: false, down: false }

  // Reads

  let read = false
  Object.defineProperty(props, "pointer", {
    enumerable: true,
    get: () => {
      read = true
      return pointer
    },
  })

  let used = false
  const track = (draw: () => void) => {
    read = false
    draw()
    used = read
  }

  // Events

  const onMove = (event: PointerEvent) => {
    if (!event.isPrimary) return
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((event.clientX - rect.left) / rect.width) * props.width
    pointer.y = ((event.clientY - rect.top) / rect.height) * props.height
    pointer.inside = true
    pointer.down = (event.buttons & 1) !== 0
    if (used) onChange()
  }

  const onLeave = (event: PointerEvent) => {
    if (!event.isPrimary) return
    pointer.inside = false
    pointer.down = false
    if (used) onChange()
  }

  const events = ["pointermove", "pointerdown", "pointerup"] as const

  // Start and stop

  return {
    track,
    start: () => {
      pointer.x = props.width / 2
      pointer.y = props.height / 2
      for (const name of events) canvas.addEventListener(name, onMove)
      canvas.addEventListener("pointerleave", onLeave)
      canvas.addEventListener("pointercancel", onLeave)
    },
    stop: () => {
      for (const name of events) canvas.removeEventListener(name, onMove)
      canvas.removeEventListener("pointerleave", onLeave)
      canvas.removeEventListener("pointercancel", onLeave)
    },
  }
}
