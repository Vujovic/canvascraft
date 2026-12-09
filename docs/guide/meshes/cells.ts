import { color, createRandom, defineSketch, delaunay, poissonDisk, voronoi } from "@canvascraft/core"

import type { Box } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#f4efe6" },
  sketch: () => {
    const palette = color.scale(["#264653", "#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"], 7).map(color.toCss)

    return ({ context, width, height }) => {
      const random = createRandom("cells")
      const points = poissonDisk({ width, height, minDistance: 48, random: random.value })
      const mesh = delaunay(points)
      const box: Box = [
        [0, 0],
        [width, height],
      ]
      const cells = voronoi(points, box, mesh)

      context.lineJoin = "round"
      context.lineWidth = 4
      context.strokeStyle = "#f4efe6"
      for (const cell of cells) {
        context.fillStyle = random.pick(palette)
        context.beginPath()
        for (const [x, y] of cell) context.lineTo(x, y)
        context.closePath()
        context.fill()
        context.stroke()
      }

      context.lineWidth = 1
      context.strokeStyle = "rgb(16 19 28 / 0.35)"
      context.beginPath()
      for (const [a, b] of mesh.edges) {
        context.moveTo(...points[a]!)
        context.lineTo(...points[b]!)
      }
      context.stroke()

      context.fillStyle = "#10131c"
      for (const [x, y] of points) {
        context.beginPath()
        context.arc(x, y, 2.5, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
