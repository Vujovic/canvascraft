import type { NoParams, ParamSchema } from "../params/params"
import type { ContextMap, ContextType, SketchHooks, SketchProps, SketchSettings } from "./types"

/**
 * Everything the sketch modules share. Internal: `createSketch` builds it once and hands it to each module,
 * so they all read the current `settings` and `hooks` instead of a copy.
 */
export interface SketchState<T extends ContextType = "2d", P extends ParamSchema = NoParams> {
  /** The canvas being drawn on. */
  readonly canvas: HTMLCanvasElement
  /** Its context, fetched once when the sketch is created. */
  readonly context: ContextMap[ContextType]
  /** The canvas's parent element; its size decides the layout. */
  readonly parent: HTMLElement
  /** The props passed to every hook. Modules update it in place. */
  readonly props: SketchProps<T, P>
  /** The current settings. Replaced by `update()`. */
  settings: SketchSettings<T>
  /** The hooks the sketch function returned. Replaced by `reload()`. */
  hooks: SketchHooks<T, P>
  /** The length of the decoded `settings.audio`, in seconds. The duration when `settings.duration` isn't set. */
  trackDuration?: number
}
