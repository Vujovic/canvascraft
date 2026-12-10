import { createSketch } from "@canvascraft/core"
import { createPanel } from "@canvascraft/panel"

import grid from "./sketches/grid"

import "./plain.css"

const canvas = document.querySelector("canvas")!
const manager = await createSketch(canvas, grid)
const panel = createPanel(manager, { title: "Grid", collapsed: false })

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    panel.destroy()
    manager.destroy()
  })
}
