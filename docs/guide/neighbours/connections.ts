import { createRandom, createSpatialHash, defineSketch } from "@canvascraft/core"

import type { Point } from "@canvascraft/core"

interface Particle {
  position: Point
  velocity: Point
}

export default defineSketch({
  settings: { background: "#10131c", animate: true },
  sketch: ({ width, height }) => {
    const random = createRandom("connections")
    const particles: Particle[] = Array.from({ length: 220 }, () => ({
      position: [random.range(width), random.range(height)],
      velocity: [random.range(-0.6, 0.6), random.range(-0.6, 0.6)],
    }))
    const reach = 70
    const hash = createSpatialHash<Particle>(reach)

    return ({ context, width, height }) => {
      hash.clear()
      for (const particle of particles) {
        const { position, velocity } = particle
        position[0] = (position[0] + velocity[0] + width) % width
        position[1] = (position[1] + velocity[1] + height) % height
        hash.insert(position, particle)
      }

      context.lineWidth = 1.5
      for (const a of particles) {
        for (const b of hash.query(a.position, reach)) {
          if (b === a) continue
          const distance = Math.hypot(a.position[0] - b.position[0], a.position[1] - b.position[1])
          context.strokeStyle = `rgb(17 237 248 / ${(1 - distance / reach) * 0.5})`
          context.beginPath()
          context.moveTo(...a.position)
          context.lineTo(...b.position)
          context.stroke()
        }
      }

      context.fillStyle = "#34d399"
      for (const { position } of particles) {
        context.beginPath()
        context.arc(position[0], position[1], 2.5, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
