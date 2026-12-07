/** A tiny typed event emitter: `subscribe` returns a function that unsubscribes. */
export interface Emitter<T> {
  /** Calls every current listener with `value`, in the order they subscribed. */
  emit: (value: T) => void
  /** Adds a listener. Call the returned function to remove it again. */
  subscribe: (listener: (value: T) => void) => () => void
}

/** Creates an `Emitter`. Internal: sketch modules use it to tell each other, and `subscribe` callers, about changes. */
export function createEmitter<T>(): Emitter<T> {
  const listeners = new Set<(value: T) => void>()
  return {
    emit: (value) => {
      for (const listener of listeners) listener(value)
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
