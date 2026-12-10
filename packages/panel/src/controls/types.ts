/** What a control can do to its param. */
export interface ControlContext<V> {
  /** Sets the param. The panel then calls the control's `update` with what the store really holds. */
  set: (value: V) => void
  /** Starts a drag, so all its changes undo as one step. */
  begin: () => void
  /** Ends a drag. */
  end: () => void
}

/** One param's input. */
export interface Control<V> {
  /** The input, placed at the right side of the row. */
  readonly element: HTMLElement
  /** Shows a value from the store. */
  update(value: V): void
}
