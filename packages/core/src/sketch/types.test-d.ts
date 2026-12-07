import { expectTypeOf } from "vitest"
import { param } from "../params/params"
import { createRandom } from "../utils/random"
import { createSketch } from "./create-sketch"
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

declare const canvas: HTMLCanvasElement

// @ts-expect-error context is required when the type isn't "2d"
void createSketch<"webgl2">(canvas, () => () => {}, {})

void createSketch<"webgl2">(canvas, () => () => {}, { context: "webgl2" })
void createSketch(canvas, () => () => {})

const gl = defineSketch({ context: "webgl2" }, () => () => {})
void createSketch(canvas, gl.sketch, gl.settings)

// Object form: params and context flow into the sketch and the manager
const grid = defineSketch({
  settings: { context: "webgl2" },
  params: { count: param.int(12), shape: param.select("dot", ["dot", "line"]) },
  sketch: ({ params, context }) => {
    expectTypeOf(params.count).toBeNumber()
    expectTypeOf(context).toEqualTypeOf<WebGL2RenderingContext>()
    return ({ params: live }) => {
      expectTypeOf(live.shape).toEqualTypeOf<"dot" | "line">()
    }
  },
})

void createSketch(canvas, grid).then((manager) => {
  expectTypeOf(manager.params.get("shape")).toEqualTypeOf<"dot" | "line">()
  // @ts-expect-error not one of the options
  manager.params.set({ shape: "triangle" })
  // @ts-expect-error unknown param
  manager.params.set({ size: 1 })
})

// Without params, `props.params` is empty
defineSketch({
  sketch:
    ({ params }) =>
    () =>
      expectTypeOf(params).toEqualTypeOf<Readonly<Record<never, never>>>(),
})
