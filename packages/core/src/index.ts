export { createSketch } from "./sketch/create-sketch"
export type { CreateSketchOptions, SketchManager, UpdateOptions } from "./sketch/create-sketch"

export { defineSketch } from "./sketch/define"
export { resolveHotkeys } from "./sketch/hotkeys"
export type { SketchDefinition, SketchDefinitionInput } from "./sketch/define"

export { param } from "./params/params"
export type {
  BooleanParam,
  ColorParam,
  IntParam,
  NoParams,
  NumberParam,
  Param,
  ParamOptions,
  ParamSchema,
  ParamValues,
  RangeOptions,
  SeedParam,
  SelectParam,
  TextParam,
  Vec2Param,
} from "./params/params"
export type { ParamListener, ParamStore } from "./params/store"
export type { ParamHistory } from "./params/history"

export { convert } from "./units/units"
export type { Unit } from "./units/units"

export { paperSizes } from "./units/paper-sizes"
export type { PaperSize } from "./units/paper-sizes"

export type { ImageEncoding } from "./sketch/export"

export { SvgExportError } from "./sketch/svg"
export type { UnsupportedCall } from "./sketch/svg"

export { createRandom, randomSeed } from "./utils/random"
export type { Random } from "./utils/random"

export { createNoise } from "./utils/noise"
export type { FbmOptions, Noise } from "./utils/noise"

export * from "./utils/math"
export * from "./utils/easing"
export * from "./utils/sampling"

export { delaunay, relax, voronoi } from "./utils/delaunay"
export type { Delaunay } from "./utils/delaunay"

export { createQuadtree, createSpatialHash } from "./utils/spatial"
export type { Quadtree, SpatialHash } from "./utils/spatial"

export { textToPoints } from "./utils/text"
export type { TextToPointsOptions } from "./utils/text"

/** 2D vectors as `[x, y]` tuples: add, scale, rotate, normalize and more. Every function returns a new vector. */
export * as vec2 from "./utils/vec2"
export type { Vec2 } from "./utils/vec2"

/** Paths and polygons as arrays of points: bounds, area, clipping, hatching, smoothing and resampling. */
export * as geometry from "./utils/geometry"
export type { Box, Path, Point } from "./utils/geometry"

/** Colours as `[r, g, b, a]` tuples: parse, mix and adjust in OKLCH, then `toCss` for the canvas. */
export * as color from "./utils/color"
export type { ColorInput, Hsl, NamedColor, Oklch, Rgba } from "./utils/color"

export type * from "./sketch/types"
