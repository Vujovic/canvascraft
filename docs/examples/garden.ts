import { color, createRandom, defineSketch, poissonDisk } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#f4efe6" },
  sketch: () => {
    const palette = color.scale(["#e76f51", "#f4a261", "#e9c46a", "#2a9d8f"], 6).map(color.toCss)

    return ({ context, width, height }) => {
      // A fresh generator each render, so a resize redraws the same garden
      const random = createRandom("garden")
      const spacing = Math.min(width, height) * 0.08
      // Flowers are at least `spacing` apart, so each one fits in a circle of half that
      const points = poissonDisk({ width, height, minDistance: spacing, random: random.value })
      const radius = spacing * 0.45

      for (const [x, y] of points) {
        const petals = random.rangeFloor(5, 9)
        const turn = random.range(0, Math.PI * 2)
        const size = radius * random.range(0.6, 1)

        context.fillStyle = random.pick(palette)
        for (let i = 0; i < petals; i++) {
          const angle = turn + (i / petals) * Math.PI * 2
          context.beginPath()
          context.ellipse(
            x + Math.cos(angle) * size * 0.5,
            y + Math.sin(angle) * size * 0.5,
            size * 0.5,
            size * 0.22,
            angle,
            0,
            Math.PI * 2,
          )
          context.fill()
        }

        context.fillStyle = "#264653"
        context.beginPath()
        context.arc(x, y, size * 0.18, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
