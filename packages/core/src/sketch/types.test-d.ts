import { expectTypeOf } from "vitest"
import { createRandom } from "../utils/random"
import { defineSketch } from "./define"

defineSketch({}, ({ context }) => {
  expectTypeOf(context).toEqualTypeOf<CanvasRenderingContext2D>()
  return () => {}
})

defineSketch({ context: "webgl2" }, ({ context }) => {
  expectTypeOf(context).toEqualTypeOf<WebGL2RenderingContext>()
  return {
    render: ({ context: gl, playhead }) => {
      expectTypeOf(gl).toEqualTypeOf<WebGL2RenderingContext>()
      expectTypeOf(playhead).toBeNumber()
    },
  }
})

defineSketch({ context: "webgl2", attributes: { preserveDrawingBuffer: true } }, () => () => {})

// @ts-expect-error willReadFrequently is a 2D-only attribute
defineSketch({ context: "webgl2", attributes: { willReadFrequently: true } }, () => () => {})

// @ts-expect-error not a preset
defineSketch({ dimensions: "A2" }, () => () => {})

// @ts-expect-error not a unit
defineSketch({ units: "km" }, () => () => {})

expectTypeOf(createRandom().pick(["a", "b"] as const)).toEqualTypeOf<"a" | "b">()

// #TODO
// declare const canvas: HTMLCanvasElement
// // @ts-expect-error context is required when the type isn't "2d"
// void createSketch<"webgl2">(canvas, () => () => {}, {})
