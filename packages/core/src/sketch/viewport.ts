import { computeLayout } from "./layout"

import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType } from "./types"

/** Keeps the canvas sized to its parent and the screen's pixel ratio. */
export interface Viewport {
  /** Recomputes the layout, resizes the canvas, copies the layout into `props` and calls the `resize` hook. */
  resize: () => void
  /** Starts resizing automatically when the parent's size or the pixel ratio changes. */
  start: () => void
  /** Stops the automatic resizing again. */
  stop: () => void
}

/**
 * Creates the `Viewport`. Internal: `onChange` runs after every automatic resize, so `createSketch` can redraw.
 * Automatic resizes are skipped while exporting, because exports use their own size.
 */
export function createViewport<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  onChange: () => void,
): Viewport {
  const { canvas, parent, props } = state

  // Layout

  const resize = () => {
    const layout = computeLayout(
      state.settings,
      parent.clientWidth,
      parent.clientHeight,
      window.devicePixelRatio,
      props.exporting,
    )
    if (canvas.width !== layout.canvasWidth) canvas.width = layout.canvasWidth
    if (canvas.height !== layout.canvasHeight) canvas.height = layout.canvasHeight
    canvas.style.width = `${layout.styleWidth}px`
    canvas.style.height = `${layout.styleHeight}px`
    Object.assign(props, layout)
    state.hooks.resize?.(props)
  }

  const autoResize = () => {
    if (props.exporting) return
    resize()
    onChange()
  }

  // Parent size

  const observer = new ResizeObserver(autoResize)

  // Pixel ratio
  // A `(resolution: Xdppx)` query only fires once, when the ratio stops being X, so it is re-created each time.

  let pixelRatioQuery: MediaQueryList | undefined

  const watchPixelRatio = () => {
    pixelRatioQuery?.removeEventListener("change", onPixelRatioChange)
    pixelRatioQuery = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`)
    pixelRatioQuery.addEventListener("change", onPixelRatioChange)
  }

  const onPixelRatioChange = () => {
    watchPixelRatio()
    autoResize()
  }

  // Start and stop

  return {
    resize,
    start: () => {
      observer.observe(parent)
      watchPixelRatio()
    },
    stop: () => {
      observer.disconnect()
      pixelRatioQuery?.removeEventListener("change", onPixelRatioChange)
      pixelRatioQuery = undefined
    },
  }
}
