import { shallowReactive } from "vue"
import dots from "./sketches/dots"
import shader from "./sketches/shader"
import grid from "./sketches/grid"

export const sketches = shallowReactive({ dots, shader, grid })

if (import.meta.hot) {
  import.meta.hot.accept("./sketches/dots", (mod) => {
    const next = mod?.default as typeof dots | undefined
    if (next) sketches.dots = next
  })
  import.meta.hot.accept("./sketches/shader", (mod) => {
    const next = mod?.default as typeof shader | undefined
    if (next) sketches.shader = next
  })
  import.meta.hot.accept("./sketches/grid", (mod) => {
    const next = mod?.default as typeof grid | undefined
    if (next) sketches.grid = next
  })
}
