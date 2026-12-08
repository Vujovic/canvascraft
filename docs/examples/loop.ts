import { createRandom, defineSketch } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 4 },
  sketch: () => {
    const random = createRandom("loop")
    const rings = 7
    const steps = 160

    return ({ context, width, height, playhead }) => {
      const size = Math.min(width, height)
      context.lineWidth = size * 0.006

      for (let ring = 0; ring < rings; ring++) {
        const radius = size * (0.1 + ring * 0.045)
        context.strokeStyle = `oklch(0.75 0.15 ${160 + ring * 20})`
        context.beginPath()

        for (let i = 0; i <= steps; i++) {
          const angle = (i / steps) * Math.PI * 2
          const x = Math.cos(angle)
          const y = Math.sin(angle)
          // Noise sampled on a circle, so the outline closes on itself
          const n = random.loopNoise(x + ring, y, playhead, 0.6)
          const r = radius * (1 + n * 0.25)
          context.lineTo(width / 2 + x * r, height / 2 + y * r)
        }

        context.stroke()
      }
    }
  },
})
