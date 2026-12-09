import { createRandom, defineSketch, relax, voronoi } from "@canvascraft/core"

import type { Box, Point } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 8 },
  sketch: () => {
    let points: Point[] = []
    let step = 0

    return ({ context, width, height, playhead }) => {
      const box: Box = [
        [0, 0],
        [width, height],
      ]
      const target = Math.floor(Math.min(playhead * 1.25, 1) * 20)

      if (target < step || points.length === 0) {
        const random = createRandom("relax")
        points = Array.from({ length: 160 }, () => [random.range(0, width), random.range(0, height)] as Point)
        step = 0
      }
      while (step < target) {
        points = relax(points, box)
        step++
      }

      context.lineJoin = "round"
      context.lineWidth = 1.5
      context.strokeStyle = "#11edf8"
      for (const cell of voronoi(points, box)) {
        context.beginPath()
        for (const [x, y] of cell) context.lineTo(x, y)
        context.closePath()
        context.stroke()
      }

      context.fillStyle = "#34d399"
      for (const [x, y] of points) {
        context.beginPath()
        context.arc(x, y, 3, 0, Math.PI * 2)
        context.fill()
      }

      context.fillStyle = "rgb(255 255 255 / 0.7)"
      context.font = "14px system-ui, sans-serif"
      context.fillText(`relax × ${step}`, 12, height - 12)
    }
  },
})
