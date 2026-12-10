import { color, defineSketch, geometry, vec2 } from "@canvascraft/core"

import type { Point } from "@canvascraft/core"

const stops = ["#34d399", "#11edf8", "#818cf8"]
const strands = 7
const gap = 6

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 12 },
  sketch: () => {
    return ({ context, width, height, playhead }) => {
      const turn = playhead * Math.PI * 2
      const radius = Math.min(width, height) * 0.32
      const points: Point[] = Array.from({ length: 7 }, (_, i) => {
        const angle = (i / 7) * Math.PI * 2
        const r = radius * (1 + 0.18 * Math.sin(angle * 3 + turn + i))
        return [width / 2 + Math.cos(angle) * r * 1.4, height / 2 + Math.sin(angle) * r]
      })
      const span = (i: number) =>
        [-1, 0, 1, 2].map((k) => points[(i + k + points.length) % points.length]!) as [Point, Point, Point, Point]

      for (let s = 0; s < strands; s++) {
        const offset = (s - (strands - 1) / 2) * gap
        context.strokeStyle = color.toCss(color.gradient(stops, s / (strands - 1)))
        context.lineWidth = 1.5
        context.beginPath()
        for (let i = 0; i < points.length; i++) {
          const [a, b, c, d] = span(i)
          for (let j = 0; j <= 24; j++) {
            const t = j / 24
            const normal = vec2.rotate(vec2.normalize(geometry.curveTangent(a, b, c, d, t)), Math.PI / 2)
            const [x, y] = vec2.add(geometry.curvePoint(a, b, c, d, t), vec2.scale(normal, offset))
            context.lineTo(x, y)
          }
        }
        context.closePath()
        context.stroke()
      }

      for (const [x, y] of points) {
        context.fillStyle = "rgb(255 255 255 / 0.5)"
        context.beginPath()
        context.arc(x, y, 3, 0, Math.PI * 2)
        context.fill()
      }

      for (let n = 0; n < 3; n++) {
        const along = ((playhead + n / 3) % 1) * points.length
        const [a, b, c, d] = span(Math.floor(along))
        const [x, y] = geometry.curvePoint(a, b, c, d, along % 1)
        const tangent = geometry.curveTangent(a, b, c, d, along % 1)
        context.save()
        context.translate(x, y)
        context.rotate(vec2.angle(tangent))
        context.fillStyle = "#ffffff"
        context.beginPath()
        context.moveTo(14, 0)
        context.lineTo(-8, -9)
        context.lineTo(-3, 0)
        context.lineTo(-8, 9)
        context.closePath()
        context.fill()
        context.restore()
      }
    }
  },
})
