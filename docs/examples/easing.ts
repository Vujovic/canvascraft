import {
  defineSketch,
  easeInBack,
  easeInCirc,
  easeInCubic,
  easeInExpo,
  easeInOutBack,
  easeInOutCirc,
  easeInOutCubic,
  easeInOutExpo,
  easeInOutQuad,
  easeInOutSine,
  easeInQuad,
  easeInSine,
  easeOutBack,
  easeOutCirc,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  easeOutSine,
  linear,
  param,
  pingPong,
} from "@canvascraft/core"
import type { Easing } from "@canvascraft/core"

// Each family in its three forms: in, out, in-out
const families: [name: string, forms: [Easing, Easing, Easing]][] = [
  ["Linear", [linear, linear, linear]],
  ["Sine", [easeInSine, easeOutSine, easeInOutSine]],
  ["Quad", [easeInQuad, easeOutQuad, easeInOutQuad]],
  ["Cubic", [easeInCubic, easeOutCubic, easeInOutCubic]],
  ["Expo", [easeInExpo, easeOutExpo, easeInOutExpo]],
  ["Circ", [easeInCirc, easeOutCirc, easeInOutCirc]],
  ["Back", [easeInBack, easeOutBack, easeInOutBack]],
]
const forms = ["in", "out", "inOut"] as const

export default defineSketch({
  settings: { background: "#10131c", animate: true, duration: 3 },
  params: {
    form: param.select("inOut", forms),
  },
  sketch: () => {
    return ({ context, width, height, playhead, params }) => {
      const rowHeight = height / (families.length + 2) // a spare row at the bottom for the controls
      const graph = rowHeight * 0.6
      const left = width * 0.08 + graph * 2.6
      const right = width * 0.92
      const t = pingPong(playhead) // 0 → 1 → 0 over each loop
      const form = forms.indexOf(params.form)

      context.font = `${rowHeight * 0.24}px system-ui, sans-serif`
      context.textBaseline = "middle"

      families.forEach(([name, curves], row) => {
        const ease = curves[form]!
        const y = rowHeight * (row + 1.2)
        const hue = 200 + row * 25

        // The curve itself, as a small graph
        const gx = width * 0.08
        context.strokeStyle = `oklch(0.75 0.13 ${hue} / 0.8)`
        context.lineWidth = 1.5
        context.beginPath()
        for (let i = 0; i <= 40; i++) {
          const u = i / 40
          context.lineTo(gx + u * graph, y + graph / 2 - ease(u) * graph)
        }
        context.stroke()

        context.fillStyle = "#8b93a7"
        context.fillText(name, gx + graph * 1.25, y)

        // The track and the dot moving along it
        context.strokeStyle = "#262c3b"
        context.beginPath()
        context.moveTo(left, y)
        context.lineTo(right, y)
        context.stroke()

        context.fillStyle = `oklch(0.75 0.13 ${hue})`
        context.beginPath()
        context.arc(left + ease(t) * (right - left), y, rowHeight * 0.16, 0, Math.PI * 2)
        context.fill()
      })
    }
  },
})
