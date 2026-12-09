import { expect, it } from "vitest"

import * as vue from "./index"

it("exports the public API", () => {
  expect(Object.keys(vue).sort()).toMatchInlineSnapshot(`
    [
      "Sketch",
      "SketchPanel",
      "useSketch",
    ]
  `)
})
