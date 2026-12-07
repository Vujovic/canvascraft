import { expectTypeOf } from "vitest"
import { defaultValues, param, type ParamValues } from "./params"

const schema = {
  seed: param.seed(1),
  count: param.int(12),
  on: param.boolean(true),
  dot: param.color("tomato"),
  shape: param.select("circle", ["circle", "square"]),
  size: param.select(2, [1, 2, 4]),
  at: param.vec2([0, 0]),
  title: param.text("hi"),
}

expectTypeOf(defaultValues(schema)).toEqualTypeOf<{
  seed: number
  count: number
  on: boolean
  dot: string
  shape: "circle" | "square"
  size: 1 | 2 | 4
  at: [x: number, y: number]
  title: string
}>()

// @ts-expect-error the value must be one of the options
param.select("triangle", ["circle", "square"])
expectTypeOf<ParamValues<{ n: ReturnType<typeof param.number> }>>().toEqualTypeOf<{ n: number }>()
