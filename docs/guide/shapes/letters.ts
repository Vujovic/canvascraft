import { color, createRandom, defineSketch, geometry, textToPoints } from "@canvascraft/core"

import type { Point } from "@canvascraft/core"

const stops = ["#2a9d8f", "#e9c46a", "#f4a261", "#e76f51"]

export default defineSketch({
  settings: { background: "#10131c" },
  sketch: () => {
    const random = createRandom("letters")
    let points: Point[] = []
    let spacing = 10

    return {
      resize: ({ width, height }) => {
        const size = Math.min(width * 0.32, height * 0.85)
        spacing = Math.max(6, size / 16)
        points = textToPoints("craft", {
          font: `bold ${size}px sans-serif`,
          x: width / 2,
          y: height / 2,
          align: "center",
          baseline: "middle",
          spacing,
        })
      },
      render: ({ context, width }) => {
        for (const point of points) {
          const t = random.fbm2D(point[0], point[1], { frequency: 0.004, octaves: 2 }) * 0.5 + 0.5
          const hexagon = geometry.polygon(point, spacing * (0.38 + 0.12 * t), 6)
          context.fillStyle = color.toCss(color.gradient(stops, point[0] / width))
          context.beginPath()
          geometry.tracePath(context, hexagon, true)
          context.fill()
        }
      },
    }
  },
})
