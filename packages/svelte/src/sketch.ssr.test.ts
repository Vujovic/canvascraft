import { render } from "svelte/server"
import { expect, it, vi } from "vitest"

import Sketch from "./Sketch.svelte"

it("renders on the server without running the sketch", () => {
  const setup = vi.fn(() => () => {})
  const { body } = render(Sketch, { props: { sketch: setup } })

  expect(body).toContain("<canvas")
  expect(setup).not.toHaveBeenCalled()
})
