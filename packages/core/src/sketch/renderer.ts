import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType } from "./types"

/** Draws one frame. */
export interface Renderer {
  /** Renders right away by calling the `render` hook, then notifies listeners. Does nothing without a `render` hook. */
  render: () => void
}

/** Options for the renderer. */
export interface RendererOptions {
  /** Runs around each draw, so a framework can track what the sketch reads (the Vue package uses it). */
  wrapRender?: (draw: () => void) => void
  /** Tells listeners that `props` changed. */
  notify: () => void
}

/**
 * Creates the `Renderer`. Internal: it prepares the context before the `render` hook runs.
 * For 2D it fills the background and scales to sketch units; for WebGL it sets the viewport.
 */
export function createRenderer<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { wrapRender, notify }: RendererOptions,
): Renderer {
  const { canvas, context, props } = state

  // Drawing

  const fillBackground = (context: CanvasRenderingContext2D) => {
    const { background } = state.settings
    if (!background) return
    context.save()
    if (background === "transparent") {
      context.clearRect(0, 0, canvas.width, canvas.height)
    } else {
      context.fillStyle = background
      context.fillRect(0, 0, canvas.width, canvas.height)
    }
    context.restore()
  }

  const draw = () => {
    const { render } = state.hooks
    if (!render) return
    if (context instanceof CanvasRenderingContext2D) {
      fillBackground(context)
      context.save()
      context.scale(props.scaleX, props.scaleY)
      render(props)
      context.restore()
    } else {
      context.viewport(0, 0, canvas.width, canvas.height)
      render(props)
    }
  }

  // Rendering

  return {
    render: () => {
      if (!state.hooks.render) return
      if (wrapRender) wrapRender(draw)
      else draw()
      notify()
    },
  }
}
