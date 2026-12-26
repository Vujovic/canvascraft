import type { ImageEncoding } from "./export"
import type { PaperSize } from "../units/paper-sizes"
import type { Unit } from "../units/units"
import type { NoParams, ParamSchema, ParamValues } from "../params/params"

/** The rendering context for each `context` setting. */
export interface ContextMap {
  "2d": CanvasRenderingContext2D
  webgl: WebGLRenderingContext
  webgl2: WebGL2RenderingContext
}

/** The creation attributes each context accepts, passed as `settings.attributes`. */
export interface AttributesMap {
  "2d": CanvasRenderingContext2DSettings
  webgl: WebGLContextAttributes
  webgl2: WebGLContextAttributes
}

/**
 * The kinds of context a sketch can draw with.
 *
 * @example
 * defineSketch({ context: "webgl2" }, ({ context }) => () => {}) // context: WebGL2RenderingContext
 */
export type ContextType = keyof ContextMap

/**
 * Where the pointer (mouse, pen or finger) is, in the sketch's `units`. Only the main pointer is tracked.
 *
 * @example
 * const render: RenderFn = ({ context, pointer }) => {
 *   if (pointer.inside) context.fillRect(pointer.x - 5, pointer.y - 5, 10, 10)
 * }
 */
export interface SketchPointer {
  /** Distance from the left edge, in `units`, bleed included. Keeps its last value when the pointer leaves. */
  x: number
  /** Distance from the top edge, in `units`, bleed included. Keeps its last value when the pointer leaves. */
  y: number
  /** Whether the pointer is over the canvas. */
  inside: boolean
  /** Whether the main button is pressed, or a finger or pen touches the canvas. */
  down: boolean
}

/**
 * Where a sketch's audio comes from: a URL, a `File` or `Blob` (such as one from a file input), or `"microphone"`
 * for live input. The browser asks for permission to use the microphone.
 *
 * @example
 * defineSketch({ animate: true, audio: "/track.mp3" }, () => () => {})
 * defineSketch({ animate: true, audio: "microphone" }, () => () => {})
 */
export type AudioSource = "microphone" | (string & {}) | Blob

/**
 * How loud the sketch's audio is at the current `time`. Every number goes from 0 (silent) to 1, and the values for a
 * given time are always the same, so they also work while paused, after a seek and in recordings.
 *
 * @example
 * const render: RenderFn = ({ context, width, height, audio }) => {
 *   context.beginPath()
 *   context.arc(width / 2, height / 2, 50 + audio.bass * 200, 0, Math.PI * 2)
 *   context.fill()
 * }
 */
export interface SketchAudio {
  /**
   * `"none"` without `settings.audio`, `"loading"` while the track decodes, then `"ready"`, or `"error"` if it failed.
   * `"blocked"` while the browser keeps the sound off until the person clicks or presses a key: the values still
   * follow the time, and the sound comes in on the next click or key press.
   */
  state: "none" | "loading" | "ready" | "blocked" | "error"
  /** The track's length in seconds, or `0` until it's ready. */
  duration: number
  /** Overall loudness. Most music sits around `0.2` to `0.5`. */
  level: number
  /** Loudness from 20 to 250 Hz: kick drums and bass lines. */
  bass: number
  /** Loudness from 250 to 2,000 Hz: voices and most instruments. */
  mid: number
  /** Loudness from 2,000 to 16,000 Hz: hi-hats, cymbals and air. */
  treble: number
  /** Loudness per frequency, low to high, in 1024 bins about 21.5 Hz wide (a bit wider from some microphones). */
  spectrum: Readonly<Float32Array>
  /** The last 2048 samples, from -1 to 1, for drawing the wave itself. */
  waveform: Readonly<Float32Array>
}

/**
 * Controls for the sketch's audio, as `manager.audio`. Volume and mute only change what you hear, not `props.audio`,
 * which always measures the source itself.
 *
 * @example
 * manager.audio.volume = 0.5
 * manager.audio.muted = true
 * await manager.audio.setSource(fileInput.files[0])
 */
export interface AudioControls {
  /** Playback volume, `0` or more; `1` plays the track as it is. Default: `1`. */
  volume: number
  /** Silences playback without changing `volume`. Default: `false`. */
  muted: boolean
  /**
   * Switches to another source, or to none, like `manager.update({ audio })`, and resolves once it's ready. A source
   * that fails to load resolves too: check `props.audio.state`, and `onError` gets the error.
   */
  setSource(source: AudioSource | undefined): Promise<void>
}

/**
 * What every hook receives. Sizes are in the sketch's `units`; the context is already scaled to them.
 *
 * @example
 * const render: RenderFn = ({ context, width, height, playhead }) => {
 *   context.fillRect(0, 0, width * playhead, height)
 * }
 */
export interface SketchProps<T extends ContextType = "2d", P extends ParamSchema = NoParams> {
  /** The canvas being drawn on. */
  canvas: HTMLCanvasElement
  /** Its context, typed from `settings.context`. */
  context: ContextMap[T]
  /** The current settings. Change them with `manager.update()`. */
  settings: Readonly<SketchSettings<T>>
  /** The current param values. Change them with `manager.params.set()`. */
  params: Readonly<ParamValues<P>>

  /** Drawing width in `units`, bleed included. */
  width: number
  /** Drawing height in `units`, bleed included. */
  height: number
  /** Width without the bleed. */
  trimWidth: number
  /** Height without the bleed. */
  trimHeight: number
  /** The bleed on each side, in `units`. */
  bleed: number
  /** The units you draw in. */
  units: Unit

  /** The canvas width in real pixels. */
  canvasWidth: number
  /** The canvas height in real pixels. */
  canvasHeight: number
  /** The canvas's CSS width, in pixels. */
  styleWidth: number
  /** The canvas's CSS height, in pixels. */
  styleHeight: number
  /** Real pixels per CSS pixel right now (the export pixel ratio while exporting). */
  pixelRatio: number
  /** Real pixels per unit across. The 2D context is already scaled by this. */
  scaleX: number
  /** Real pixels per unit down. */
  scaleY: number

  /** The pointer over the canvas. A still sketch whose render reads it redraws when it moves. */
  pointer: Readonly<SketchPointer>
  /** The sketch's audio at the current `time`. All zeros without `settings.audio`. */
  audio: Readonly<SketchAudio>

  /** Seconds since the start of the loop. */
  time: number
  /** Seconds since the last frame; `0` on the first frame and after seeking. */
  deltaTime: number
  /** The frame number at `fps`. */
  frame: number
  /** Goes from 0 to 1 over `duration`; always `0` without a `duration`. */
  playhead: number
  /** Frames per second (default 60). */
  fps: number
  /** The loop length in seconds, or `Infinity` without a `duration`. */
  duration: number
  /** Frames in one loop, or `Infinity` without a `duration`. */
  totalFrames: number

  /** Whether the loop is running. */
  playing: boolean
  /** True while a frame or a recording is being saved, at export size. */
  exporting: boolean
  /** True while `record()` runs. */
  recording: boolean

  /** Starts the loop. */
  play(): void
  /** Stops the loop. */
  pause(): void
  /** Plays when paused, pauses when playing. */
  togglePlay(): void
  /**
   * Renders once on the next frame. Use it when something outside the sketch changes, like a loaded image.
   *
   * @example
   * image.onload = () => props.requestRender()
   */
  requestRender(): void
}

/**
 * Draws one frame.
 *
 * @example
 * const render: RenderFn = ({ context, width, height }) => context.fillRect(0, 0, width, height)
 */
export type RenderFn<T extends ContextType = "2d", P extends ParamSchema = NoParams> = (
  props: SketchProps<T, P>,
) => void

/**
 * The hooks a sketch can return instead of a single render function.
 *
 * @example
 * defineSketch({}, () => ({
 *   resize: ({ width }) => console.log(width),
 *   render: ({ context }) => context.fillRect(0, 0, 1, 1),
 * }))
 */
export interface SketchHooks<T extends ContextType = "2d", P extends ParamSchema = NoParams> {
  /** Draws a frame. */
  render?: RenderFn<T, P>
  /** Runs after every size change, including the first. */
  resize?: RenderFn<T, P>
  /** Runs before a recording starts. */
  begin?: RenderFn<T, P>
  /** Runs after a recording ends, also when it is cancelled. */
  end?: RenderFn<T, P>
  /** Runs before the sketch is reloaded or destroyed. Free resources here. */
  unload?: RenderFn<T, P>
}

/**
 * A sketch: runs once, may be `async`, and returns a render function or hooks.
 *
 * @example
 * const sketch: SketchFn = async ({ context }) => {
 *   const image = await loadImage("/photo.jpg")
 *   return ({ width, height }) => context.drawImage(image, 0, 0, width, height)
 * }
 */
export type SketchFn<T extends ContextType = "2d", P extends ParamSchema = NoParams> = (
  props: SketchProps<T, P>,
) => RenderFn<T, P> | SketchHooks<T, P> | Promise<RenderFn<T, P> | SketchHooks<T, P>>

/**
 * How a sketch is sized, animated and exported. Every setting is optional.
 *
 * @example
 * const settings: SketchSettings = { dimensions: "A4", units: "cm", pixelsPerInch: 300, animate: true, duration: 4 }
 */
export interface SketchSettings<T extends ContextType = "2d"> {
  /** A CSS colour filled before each 2D frame, or `"transparent"` to clear it. Default: none. */
  background?: string
  /** The context to draw with. Default: `"2d"`. Can't change after the sketch is created. */
  context?: T
  /** Creation attributes for the context, like `{ preserveDrawingBuffer: true }`. */
  attributes?: AttributesMap[T]

  /** `[width, height]` in `units`, or a paper size like `"A4"`. Default: fill the parent. */
  dimensions?: readonly [width: number, height: number] | PaperSize
  /** The units you draw in. Default: `"px"`, or the paper size's own units. */
  units?: Unit
  /** Pixels per inch for physical units; sets the export resolution. Default: `72`. */
  pixelsPerInch?: number
  /** Swaps width and height if needed to match. Default: as given. */
  orientation?: "portrait" | "landscape"
  /** Extra margin on each side, in `units`, drawn around the trim size. Default: `0`. */
  bleed?: number
  /** Shrink the preview to fit the parent; never enlarges. Default: `true`. */
  scaleToFit?: boolean
  /** Space kept free around a fitted preview, in CSS pixels. Default: `40`. */
  padding?: number
  /** Preview pixel ratio. Default: the screen's. */
  pixelRatio?: number
  /**
   * Draws 2D frames this many times larger, then scales them down, so shapes that share an edge show fainter
   * seams. Costs the square of it in drawing work: `2` fills four times the pixels. Applies to the preview and to
   * image exports and recordings, not to SVG. WebGL ignores it. Default: `1`.
   */
  supersample?: number

  /**
   * A track that plays along with the sketch, following play, pause, seek and looping, and that `props.audio`
   * measures. Without a `duration`, the track's length becomes the duration. `"microphone"` measures live input
   * instead: it isn't played back, doesn't follow the time, and can't be recorded. Default: none.
   */
  audio?: AudioSource

  /** Run the animation loop. Default: `false`. */
  animate?: boolean
  /** Start playing when `animate` is on. Default: `true`. */
  playing?: boolean
  /** Frames per second, for the loop and for recordings. Default: `60`. */
  fps?: number
  /** Loop length in seconds. Needed for `playhead` and `record()`. Default: none, or the length of `audio`. */
  duration?: number
  /** Start over at the end; `false` stops instead. Default: `true`. */
  loop?: boolean

  /** Pixel ratio of exported images. Default: `1`. */
  exportPixelRatio?: number
  /** Export file name. Default: `"sketch"`. */
  name?: string
  /** Put the date and time in front of export file names. Default: `true`. */
  timestamp?: boolean
  /** Image format for exports. Default: `"image/png"`. */
  encoding?: ImageEncoding
  /** Quality from 0 to 1 for JPEG and WebP exports. */
  encodingQuality?: number
  /**
   * What `record()` saves: an MP4 video, one looping GIF or a zip of numbered frames. Default: `"mp4"`, or `"zip"` in
   * browsers that can't record video.
   */
  recordFormat?: RecordFormat
  /**
   * Save the params with every export, so it can be reproduced: a `.json` file next to a frame, an MP4 or a GIF, and
   * `params.json` inside a zip. Only for sketches with params. Default: `true`.
   */
  exportParams?: boolean
  /**
   * Keep param values in `sessionStorage`, so a reload or hot reload starts where you left off, and keep the copy
   * `manager.history.save()` makes in `localStorage`. Both are kept per `name` and param keys. Read once, when the
   * sketch is created. Default: `true`.
   */
  persistParams?: boolean
  /** `false` turns keyboard shortcuts off; a `HotkeyMap` changes single ones. Default: `true`. */
  hotkeys?: boolean | HotkeyMap
}

/**
 * `SketchSettings` for creating a sketch: `context` is required when the context type can't be `"2d"`, so the type and the
 * setting can't disagree.
 *
 * @example
 * const settings: SketchSettingsFor<"webgl2"> = { context: "webgl2" } // leaving out `context` is an error
 */
export type SketchSettingsFor<T extends ContextType = "2d"> = SketchSettings<T> &
  ("2d" extends T ? unknown : { context: T })

/** The sketch actions that have a keyboard shortcut. */
export type HotkeyAction =
  "exportFrame" | "record" | "cancelRecording" | "togglePlay" | "saveState" | "revert" | "undo" | "redo"

/**
 * Changes keyboard shortcuts. Each value is a key with optional modifiers joined by `+`, or `false` to turn it off.
 * Modifiers: `mod` (⌘ on Mac, Ctrl elsewhere), `ctrl`, `meta`, `alt`, `shift`. Keys left out keep their default:
 * `exportFrame: "mod+e"`, `record: "mod+shift+e"`, `cancelRecording: "escape"`, `togglePlay: "space"`,
 * `saveState: "mod+s"`, `revert: "mod+alt+z"`, `undo: "mod+z"`, `redo: "mod+shift+z"`. The last four only act on
 * sketches with params.
 *
 * @example
 * createSketch(canvas, sketch, { hotkeys: { togglePlay: "p", record: false } })
 */
export type HotkeyMap = Partial<Record<HotkeyAction, string | false>>

/**
 * The file `record()` saves. `"mp4"` is an H.264 video; `"gif"` is one looping animated GIF; `"zip"` holds one image per
 * frame in `encoding`.
 *
 * @example
 * defineSketch({ animate: true, duration: 3, fps: 60, recordFormat: "mp4" }, () => () => {})
 */
export type RecordFormat = "mp4" | "gif" | "zip"

/**
 * Export settings that a single `exportFrame()` or `record()` call can change. The sketch's own settings stay as they
 * are.
 *
 * @example
 * await manager.exportFrame({ encoding: "image/jpeg", exportPixelRatio: 2 })
 */
export type ExportOverrides = Pick<SketchSettings, "encoding" | "encodingQuality" | "exportPixelRatio">

/**
 * Options for `manager.exportFrame()`.
 *
 * @example
 * const blob = await manager.exportFrame({ download: false, encoding: "image/webp" })
 */
export interface ExportFrameOptions extends ExportOverrides {
  /** Download the image. Default: `true`. */
  download?: boolean
}

/**
 * Options for `manager.record()`.
 *
 * @example
 * const controller = new AbortController()
 * await manager.record({ onProgress: (p) => console.log(`${Math.round(p * 100)}%`), signal: controller.signal })
 */
export interface RecordOptions extends ExportOverrides {
  /** What to save, for this recording only. Default: `settings.recordFormat`. */
  recordFormat?: RecordFormat
  /** Download the file when done. Default: `true`. */
  download?: boolean
  /** Called after each frame with the progress from 0 to 1. */
  onProgress?: (progress: number) => void
  /** Aborting it cancels the recording; `record()` then rejects with an `AbortError`. */
  signal?: AbortSignal
}
