import type { NoParams, ParamSchema } from "../params/params"
import type { ContextType, SketchFn, SketchSettingsFor } from "./types"

/** A sketch with its settings and params, as `defineSketch` returns them. */
export interface SketchDefinition<T extends ContextType = "2d", P extends ParamSchema = NoParams> {
  settings: SketchSettingsFor<T>
  params: P
  sketch: SketchFn<T, P>
}

/** The object form of `defineSketch`. `settings` and `params` are optional. */
export interface SketchDefinitionInput<T extends ContextType = "2d", P extends ParamSchema = NoParams> {
  settings?: SketchSettingsFor<T>
  params?: P
  sketch: SketchFn<T, P>
}

/**
 * Pairs a sketch with its settings and params, so the context type and the param types flow into the sketch's props.
 * Returns a `SketchDefinition`, ready for `createSketch` or `<Sketch>`.
 *
 * @example
 * const grid = defineSketch({
 *   settings: { dimensions: "A4", units: "cm" },
 *   params: { count: param.int(12, { min: 2, max: 40, reload: true }) },
 *   sketch: ({ params }) => ({ context }) => {
 *     // params.count: number
 *   },
 * })
 * await createSketch(canvas, grid)
 */
export function defineSketch<T extends ContextType = "2d", P extends ParamSchema = NoParams>(
  definition: SketchDefinitionInput<T, P>,
): SketchDefinition<T, P>
/**
 * The two-argument form: settings, then the sketch. Kept until 1.0; prefer the object form.
 *
 * @example
 * const shader = defineSketch({ context: "webgl2", animate: true }, ({ context }) => () => {
 *   context.clear(context.COLOR_BUFFER_BIT) // context: WebGL2RenderingContext
 * })
 */
export function defineSketch<T extends ContextType = "2d">(
  settings: SketchSettingsFor<T>,
  sketch: SketchFn<T>,
): SketchDefinition<T>
export function defineSketch(
  first: SketchDefinitionInput<ContextType, ParamSchema> | SketchSettingsFor<ContextType>,
  sketch?: SketchFn<ContextType>,
): SketchDefinition<ContextType, ParamSchema> {
  if (sketch) return { settings: first as SketchSettingsFor<ContextType>, params: {}, sketch }
  const { settings = {}, params = {}, sketch: fn } = first as SketchDefinitionInput<ContextType, ParamSchema>
  return { settings, params, sketch: fn }
}
