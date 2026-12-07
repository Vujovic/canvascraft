import type { ImageEncoding } from "./export"
import type { PaperSize } from "../units/paper-sizes"
import type { Unit } from "../units/units"

export interface ContextMap {
  "2d": CanvasRenderingContext2D
  webgl: WebGLRenderingContext
  webgl2: WebGL2RenderingContext
}

export interface AttributesMap {
  "2d": CanvasRenderingContext2DSettings
  webgl: WebGLContextAttributes
  webgl2: WebGLContextAttributes
}

export type ContextType = keyof ContextMap

export interface SketchProps<T extends ContextType = "2d"> {
  canvas: HTMLCanvasElement
  context: ContextMap[T]
  settings: Readonly<SketchSettings<T>>

  width: number
  height: number
  trimWidth: number
  trimHeight: number
  bleed: number
  units: Unit

  canvasWidth: number
  canvasHeight: number
  styleWidth: number
  styleHeight: number
  pixelRatio: number
  scaleX: number
  scaleY: number

  time: number
  deltaTime: number
  frame: number
  playhead: number
  fps: number
  duration: number
  totalFrames: number

  playing: boolean
  exporting: boolean
  recording: boolean

  play(): void
  pause(): void
  togglePlay(): void
  render(): void
}

export type RenderFn<T extends ContextType = "2d"> = (props: SketchProps<T>) => void

export interface SketchHooks<T extends ContextType = "2d"> {
  render?: RenderFn<T>
  resize?: RenderFn<T>
  begin?: RenderFn<T>
  end?: RenderFn<T>
  unload?: RenderFn<T>
}

export type SketchFn<T extends ContextType = "2d"> = (
  props: SketchProps<T>,
) => RenderFn<T> | SketchHooks<T> | Promise<RenderFn<T> | SketchHooks<T>>

export interface SketchSettings<T extends ContextType = "2d"> {
  background?: string
  context?: T
  attributes?: AttributesMap[T]

  dimensions?: readonly [width: number, height: number] | PaperSize
  units?: Unit
  pixelsPerInch?: number
  orientation?: "portrait" | "landscape"
  bleed?: number
  scaleToFit?: boolean
  padding?: number
  pixelRatio?: number

  animate?: boolean
  playing?: boolean
  fps?: number
  duration?: number
  loop?: boolean

  exportPixelRatio?: number
  name?: string
  timestamp?: boolean
  encoding?: ImageEncoding
  encodingQuality?: number
  hotkeys?: boolean
}

export interface RecordOptions {
  download?: boolean
  onProgress?: (progress: number) => void
  signal?: AbortSignal
}
