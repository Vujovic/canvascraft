import { redirectContext } from "./svg"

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
 * With `supersample` above 1, 2D frames are drawn on a larger hidden canvas and scaled down onto the real one.
 */
export function createRenderer<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { wrapRender, notify }: RendererOptions,
): Renderer {
  const { canvas, context, props } = state

  let layer: CanvasRenderingContext2D | undefined

  const fillBackground = (target: CanvasRenderingContext2D) => {
    const { background } = state.settings
    if (!background) return
    const { width, height } = target.canvas
    target.save()
    if (background === "transparent") {
      target.clearRect(0, 0, width, height)
    } else {
      target.fillStyle = background
      target.fillRect(0, 0, width, height)
    }
    target.restore()
  }

  const drawScaled = (target: CanvasRenderingContext2D, factor: number) => {
    fillBackground(target)
    target.save()
    target.scale(props.scaleX * factor, props.scaleY * factor)
    state.hooks.render?.(props)
    target.restore()
  }

  const supersample = () => {
    const factor = state.settings.supersample ?? 1
    const svg = props.exporting && state.settings.encoding === "image/svg+xml"
    return svg ? 1 : factor
  }

  const layerFor = (factor: number) => {
    if (!layer) {
      const attributes: CanvasRenderingContext2DSettings | undefined = state.settings.attributes
      const created = document.createElement("canvas").getContext("2d", attributes)
      if (!created) throw new Error("[canvascraft] Could not create the 2D context for supersampling")
      layer = created
    }
    const width = Math.round(canvas.width * factor)
    const height = Math.round(canvas.height * factor)
    if (layer.canvas.width !== width) layer.canvas.width = width
    if (layer.canvas.height !== height) layer.canvas.height = height
    return layer
  }

  const drawSupersampled = (context: CanvasRenderingContext2D, factor: number) => {
    const target = layerFor(factor)
    const restore = redirectContext(context, target)
    try {
      drawScaled(target, factor)
    } finally {
      restore()
    }
    context.save()
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.globalAlpha = 1
    context.globalCompositeOperation = "copy"
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = "high"
    context.drawImage(target.canvas, 0, 0, canvas.width, canvas.height)
    context.restore()
  }

  const draw = () => {
    if (!state.hooks.render) return
    if (context instanceof CanvasRenderingContext2D) {
      const factor = supersample()
      if (factor > 1) drawSupersampled(context, factor)
      else drawScaled(context, 1)
      if ((state.settings.supersample ?? 1) <= 1) layer = undefined
    } else {
      context.viewport(0, 0, canvas.width, canvas.height)
      state.hooks.render(props)
    }
  }

  return {
    render: () => {
      if (!state.hooks.render) return
      if (wrapRender) wrapRender(draw)
      else draw()
      notify()
    },
  }
}
