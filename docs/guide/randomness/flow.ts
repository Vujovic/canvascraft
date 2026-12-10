import { color, createRandom, defineSketch, geometry, poissonDisk } from "@canvascraft/core"

import type { Point } from "@canvascraft/core"

const palette = color.scale(["#1D4B64", "#2E7D8B", "#6AB8BE", "#EAE3D5"], 7)

export default defineSketch({
  settings: { background: "#14212B" },
  sketch: () => {
    const random = createRandom("flow")

    return ({ context, width, height }) => {
      const starts = poissonDisk({ width, height, minDistance: 26, random: random.fork("starts").value })
      context.lineWidth = 2.5
      context.lineCap = "round"
      context.lineJoin = "round"

      for (const start of starts) {
        const line: Point[] = [start]
        let [x, y] = start
        for (let step = 0; step < 24; step++) {
          const [dx, dy] = random.curl2D(x, y, 0, 0.0025)
          const length = Math.hypot(dx, dy) || 1
          x += (dx / length) * 3
          y += (dy / length) * 3
          line.push([x, y])
        }
        const t = random.fbm2D(start[0], start[1], { frequency: 0.002, octaves: 2 }) * 0.5 + 0.5
        context.strokeStyle = color.toCss(palette[Math.round(t * (palette.length - 1))]!)
        context.beginPath()
        geometry.tracePath(context, line)
        context.stroke()
      }
    }
  },
})
