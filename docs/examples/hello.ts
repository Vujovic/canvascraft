import { color, defineSketch } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 4 },
  sketch: () => {
    return ({ context, width, height, playhead }) => {
      const radius = Math.min(width, height) * 0.3

      for (let i = 0; i < 12; i++) {
        const angle = (i / 12 + playhead) * Math.PI * 2
        const x = width / 2 + Math.cos(angle) * radius
        const y = height / 2 + Math.sin(angle) * radius
        context.fillStyle = color.toCss(color.gradient(["#34d399", "#11edf8", "#818cf8"], i / 11))
        context.beginPath()
        context.arc(x, y, radius / 8, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
