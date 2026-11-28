import type { ContextType, SketchFn, SketchSettings } from "./types"

export interface SketchDefinition<T extends ContextType = "2d"> {
  settings: SketchSettings<T>
  sketch: SketchFn<T>
}

export function defineSketch<T extends ContextType = "2d">(
  settings: SketchSettings<T>,
  sketch: SketchFn<T>,
): SketchDefinition<T> {
  return { settings, sketch }
}
