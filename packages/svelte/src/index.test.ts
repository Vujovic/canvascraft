import { expect, it } from "vitest"

import * as svelte from "./index.js"

it("exports the public API", () => {
  expect(Object.keys(svelte).sort()).toMatchInlineSnapshot(`
    [
      "Sketch",
      "SketchPanel",
      "useSketch",
    ]
  `)
})
