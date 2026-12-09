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
export type { Noise } from "./utils/noise"

export * from "./utils/math"
export * from "./utils/easing"
export * from "./utils/sampling"

export * as vec2 from "./utils/vec2"
export type { Vec2 } from "./utils/vec2"

export * as geometry from "./utils/geometry"
export type { Box, Path, Point } from "./utils/geometry"

export * as color from "./utils/color"
export type { ColorInput, Hsl, NamedColor, Oklch, Rgba } from "./utils/color"

export type * from "./sketch/types"
