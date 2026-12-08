import { color, createRandom, defineSketch, param } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#0b1026" },
  params: {
    stars: param.int(120, { min: 0, max: 400 }),
    fork: param.boolean(true),
  },
  sketch: () => {
    const layers = color.scale(["#3b4a7a", "#141a33"], 4).map(color.toCss)

    return ({ context, width, height, params }) => {
      const random = createRandom("night")
      // With forks, stars and mountains each get their own sequence.
      // Without, they share one, so every extra star shifts the mountains' numbers.
      const starRandom = params.fork ? random.fork("stars") : random
      const mountainRandom = params.fork ? random.fork("mountains") : random

      // Stars first
      context.fillStyle = "#f8f4e3"
      for (let i = 0; i < params.stars; i++) {
        const x = starRandom.range(0, width)
        const y = starRandom.range(0, height * 0.7)
        const r = starRandom.range(0.4, 1.6) * (width / 600)
        context.beginPath()
        context.arc(x, y, r, 0, Math.PI * 2)
        context.fill()
      }

      // Then four ridges, back to front
      layers.forEach((fill, layer) => {
        const offset = mountainRandom.range(0, 1000) // where in the noise this ridge starts
        const base = height * (0.45 + layer * 0.12)
        const peak = height * mountainRandom.range(0.12, 0.25)

        context.fillStyle = fill
        context.beginPath()
        context.moveTo(0, height)
        for (let x = 0; x <= width; x += 4) {
          context.lineTo(x, base - (mountainRandom.noise1D(offset + x / width, 3) * 0.5 + 0.5) * peak)
        }
        context.lineTo(width, height)
        context.fill()
      })
    }
  },
})
