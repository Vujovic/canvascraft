import { createQuadtree, createRandom, defineSketch, poissonDisk } from "@canvascraft/core"

import type { Point } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 10 },
  sketch: () => {
    let size = ""
    let points: Point[] = []
    let tree = createQuadtree<Point>([
      [0, 0],
      [0, 0],
    ])

    return ({ context, width, height, playhead, pointer }) => {
      if (size !== `${width}x${height}`) {
        size = `${width}x${height}`
        points = poissonDisk({ width, height, minDistance: 26, random: createRandom("nearest").value })
        tree = createQuadtree<Point>([
          [0, 0],
          [width, height],
        ])
        for (const point of points) tree.insert(point, point)
      }

      const angle = playhead * Math.PI * 2
      const target: Point = pointer.inside
        ? [pointer.x, pointer.y]
        : [width / 2 + Math.cos(angle) * width * 0.3, height / 2 + Math.sin(angle * 2) * height * 0.25]
      const radius = 90
      const near = new Set(tree.query(target, radius))
      const closest = tree.nearest(target)

      for (const point of points) {
        context.fillStyle = near.has(point) ? "#11edf8" : "rgb(255 255 255 / 0.25)"
        context.beginPath()
        context.arc(point[0], point[1], near.has(point) ? 4 : 3, 0, Math.PI * 2)
        context.fill()
      }

      context.lineWidth = 1.5
      context.strokeStyle = "rgb(17 237 248 / 0.4)"
      context.beginPath()
      context.arc(target[0], target[1], radius, 0, Math.PI * 2)
      context.stroke()

      if (closest) {
        context.strokeStyle = "#34d399"
        context.lineWidth = 2
        context.beginPath()
        context.moveTo(...target)
        context.lineTo(...closest)
        context.stroke()
        context.fillStyle = "#34d399"
        context.beginPath()
        context.arc(closest[0], closest[1], 7, 0, Math.PI * 2)
        context.fill()
      }

      context.fillStyle = "#ffffff"
      context.beginPath()
      context.arc(target[0], target[1], 4, 0, Math.PI * 2)
      context.fill()
    }
  },
})
