import { defineSketch } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#10131c", animate: true, playing: false, audio: "/audio/cyberpunk.mp3" },
  sketch: () => {
    const ticks = 96

    return ({ context, width, height, audio }) => {
      const size = Math.min(width, height)
      const radius = size * (0.16 + audio.bass * 0.06)
      context.translate(width / 2, height / 2)

      context.fillStyle = `rgb(17 237 248 / ${audio.level * 0.25})`
      context.strokeStyle = "#11edf8"
      context.lineWidth = 2
      context.beginPath()
      context.arc(0, 0, radius, 0, Math.PI * 2)
      context.fill()
      context.stroke()

      context.lineCap = "round"
      for (let i = 0; i < ticks; i++) {
        const step = i < ticks / 2 ? i : ticks - 1 - i
        const bin = Math.round(2 * Math.pow(100, step / (ticks / 2)))
        const value = audio.spectrum[bin] ?? 0
        const angle = (i / ticks) * Math.PI * 2 - Math.PI / 2
        const inner = size * 0.26
        const outer = inner + size * 0.16 * value
        context.strokeStyle = `rgb(52 211 153 / ${0.25 + value * 0.6})`
        context.beginPath()
        context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
        context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
        context.stroke()
      }

      const sparkle = size * (0.44 + audio.treble * 0.02)
      context.fillStyle = `rgb(244 244 245 / ${Math.min(1, audio.treble * 2)})`
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2
        context.beginPath()
        context.arc(Math.cos(angle) * sparkle, Math.sin(angle) * sparkle, 2, 0, Math.PI * 2)
        context.fill()
      }
    }
  },
})
