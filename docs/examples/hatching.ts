import { createRandom, defineSketch, geometry } from "@canvascraft/core"
import type { Path, Vec2 } from "@canvascraft/core"

export default defineSketch({
  // A4 in millimetres: every number below is a real size on paper
  settings: { dimensions: "A4", units: "mm", pixelsPerInch: 300, background: "#fbfaf7" },
  sketch: () => {
    return ({ context, width, height }) => {
      const random = createRandom("plotter")
      const center: Vec2 = [width / 2, height / 2]
      const radius = 80
      const lines: Path[] = []

      for (let i = 0; i < 14; i++) {
        // A regular polygon with 3 to 6 sides, anywhere in the circle
        const sides = random.rangeFloor(3, 7)
        const size = random.range(18, 40)
        const [cx, cy] = random.insideCircle(radius)
        const turn = random.range(0, Math.PI * 2)
        const shape: Path = Array.from({ length: sides }, (_, k) => {
          const angle = turn + (k / sides) * Math.PI * 2
          return [center[0] + cx + Math.cos(angle) * size, center[1] + cy + Math.sin(angle) * size]
        })

        lines.push([...shape, shape[0]!]) // the outline, closed
        lines.push(...geometry.hatchPolygon(shape, random.range(0, Math.PI), random.range(1.2, 3)))
      }

      context.strokeStyle = "#1d1d1f"
      context.lineWidth = 0.3 // a 0.3 mm pen
      context.lineCap = "round"

      for (const line of geometry.clipPolylinesToCircle(lines, center, radius)) {
        context.beginPath()
        for (const [x, y] of line) context.lineTo(x, y)
        context.stroke()
      }

      context.beginPath()
      context.arc(center[0], center[1], radius, 0, Math.PI * 2)
      context.stroke()
    }
  },
})
