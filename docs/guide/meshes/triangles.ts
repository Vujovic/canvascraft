import { color, createRandom, defineSketch, delaunay, mapRange, poissonDisk } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c" },
  sketch: () => {
    const stops = ["#1b8f67", "#11edf8", "#818cf8"]

    return ({ context, width, height }) => {
      const random = createRandom("triangles")
      const points = poissonDisk({ width, height, minDistance: 32, random: random.value })
      const { triangles } = delaunay(points)

      context.lineJoin = "round"
      context.lineWidth = 2
      context.strokeStyle = "#10131c"

      for (const [a, b, c] of triangles) {
        const [ax, ay] = points[a]!
        const [bx, by] = points[b]!
        const [cx, cy] = points[c]!
        const t = mapRange(random.noise2D((ax + bx + cx) / 900, (ay + by + cy) / 900), -1, 1, 0, 1)

        context.fillStyle = color.toCss(color.gradient(stops, t))
        context.beginPath()
        context.moveTo(ax, ay)
        context.lineTo(bx, by)
        context.lineTo(cx, cy)
        context.closePath()
        context.fill()
        context.stroke()
      }
    }
  },
})
