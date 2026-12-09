export { default as Sketch } from "./components/Sketch.vue"
export { default as SketchPanel } from "./components/SketchPanel.vue"
export { useSketch } from "./composables/use-sketch"

export type {
  SketchControls as SketchControlsApi,
  SketchInput,
  SketchState,
  UseSketchOptions,
} from "./composables/use-sketch"
