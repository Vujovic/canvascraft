import { createRandom, defineSketch, geometry, param } from "@canvascraft/core"
import type { Vec2 } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#f4efe6" },
  params: {
    seed: param.seed(3),
    lines: param.int(300, { min: 50, max: 800 }),
    smooth: param.boolean(true),
  },
  sketch: () => {
    return ({ context, width, height, params }) => {
      const random = createRandom(params.seed)
      const size = Math.min(width, height)
      const step = size * 0.03
      context.lineWidth = size * 0.003
      context.lineCap = "round"

      for (let i = 0; i < params.lines; i++) {
        // Start anywhere, then take 20 steps in the direction the noise points
        let [x, y] = [random.range(0, width), random.range(0, height)]
        const path: Vec2[] = [[x, y]]

        for (let s = 0; s < 20; s++) {
          const angle = random.noise2D(x / size, y / size, 1.5) * Math.PI * 2
          x += Math.cos(angle) * step
          y += Math.sin(angle) * step
          path.push([x, y])
        }

        const line = params.smooth ? geometry.chaikin(path, 3) : path
        context.strokeStyle = `oklch(0.55 0.12 ${160 + (path[0]![0] / width) * 120} / 0.8)`
        context.beginPath()
        for (const [px, py] of line) context.lineTo(px, py)
        context.stroke()
      }
    }
  },
})
