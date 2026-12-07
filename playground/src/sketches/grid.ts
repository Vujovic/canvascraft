import { createRandom, defineSketch, lerp, param } from "@canvascraft/core"

const palette = ["#e63946", "#1d3557", "#457b9d", "#f4a261", "#2a9d8f"]

export default defineSketch({
  settings: { dimensions: "A4", units: "cm", pixelsPerInch: 300, background: "#f4efe6", name: "grid" },
  params: {
    seed: param.seed(1),
    count: param.int(12, { min: 2, max: 40, reload: true }),
    jitter: param.number(0.3, { min: 0, max: 1, step: 0.01, reload: true }),
  },

  sketch: ({ params }) => {
    const random = createRandom(params.seed)
    const colors = random.shuffle(palette).slice(0, 3)
    const cells: { u: number; v: number; r: number; color: string }[] = []
    for (let x = 0; x < params.count; x++) {
      for (let y = 0; y < params.count; y++) {
        cells.push({
          u: (x + 0.5) / params.count + random.gaussian(0, params.jitter / params.count),
          v: (y + 0.5) / params.count + random.gaussian(0, params.jitter / params.count),
          r: random.range(0.2, 1),
          color: random.pick(colors),
        })
      }
    }

    return ({ context, width, height }) => {
      const margin = 2
      const cell = (Math.min(width, height) - margin * 2) / params.count

      for (const c of cells) {
        context.beginPath()
        context.arc(
          lerp(margin, width - margin, c.u),
          lerp(margin, height - margin, c.v),
          c.r * cell * 0.45,
          0,
          Math.PI * 2,
        )
        context.fillStyle = c.color
        context.fill()
      }
    }
  },
})
