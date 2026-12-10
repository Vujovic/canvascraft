const recordedPaths = new WeakMap<Path2D, [method: string, args: unknown[]][]>()

const PATH_METHODS = [
  "addPath",
  "arc",
  "arcTo",
  "bezierCurveTo",
  "closePath",
  "ellipse",
  "lineTo",
  "moveTo",
  "quadraticCurveTo",
  "rect",
  "roundRect",
] as const

/**
 * Swaps the global `Path2D` for one that also remembers its calls, until the returned function is called. Internal: SVG
 * export can then draw `fill(path)` and `stroke(path)` for paths made during the render. They still work on a canvas.
 */
export function recordPath2D(): () => void {
  const Native = globalThis.Path2D
  if (typeof Native === "undefined") return () => {}

  class RecordingPath2D extends Native {
    constructor(path?: Path2D | string) {
      super(path)
      const calls: [string, unknown[]][] = []
      if (typeof path === "string") calls.push(["svg", [path]])
      else if (path) calls.push(["addPath", [path]])
      recordedPaths.set(this, calls)
    }
  }

  for (const method of PATH_METHODS) {
    const original = Reflect.get(Native.prototype, method) as (...args: unknown[]) => void
    Object.defineProperty(RecordingPath2D.prototype, method, {
      configurable: true,
      writable: true,
      value(this: Path2D, ...args: unknown[]) {
        recordedPaths.get(this)?.push([method, args])
        original.apply(this, args)
      },
    })
  }

  globalThis.Path2D = RecordingPath2D
  return () => {
    globalThis.Path2D = Native
  }
}

/** The calls a `Path2D` made while `recordPath2D` was on, or `undefined` for one made outside it. */
export const recordedCalls = (path: Path2D) => recordedPaths.get(path)
