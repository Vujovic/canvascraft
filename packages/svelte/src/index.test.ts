import { expect, it } from "vitest"

import * as svelte from "./index"

it("exports the public API", () => {
  expect(Object.keys(svelte).sort()).toMatchInlineSnapshot(`[]`)
})
