import { color, defineSketch, lerpArray, param } from "@canvascraft/core"
import type { Rgba } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#ffffff" },
  params: {
    from: param.color("#e11d48"),
    to: param.color("#16a34a"),
  },
  sketch: () => {
    return ({ context, width, height, params }) => {
      const margin = width * 0.06
      const inner = width - margin * 2
      const band = height * 0.12
      context.font = `${band * 0.28}px system-ui, sans-serif`
      context.textBaseline = "bottom"

      const label = (text: string, y: number) => {
        context.fillStyle = "#555"
        context.fillText(text, margin, y - band * 0.08)
      }

      // 1. Mixing the red, green and blue numbers directly
      const rgbTop = margin + band * 0.4
      label("RGB mix", rgbTop)
      for (let x = 0; x < inner; x++) {
        const rgb = lerpArray(color.parse(params.from), color.parse(params.to), x / inner) as Rgba
        context.fillStyle = color.toCss(rgb)
        context.fillRect(margin + x, rgbTop, 1.5, band)
      }

      // 2. color.gradient mixes in OKLab, where equal steps look equal
      const okTop = rgbTop + band * 1.6
      label("color.gradient", okTop)
      for (let x = 0; x < inner; x++) {
        context.fillStyle = color.toCss(color.gradient([params.from, params.to], x / inner))
        context.fillRect(margin + x, okTop, 1.5, band)
      }

      // 3. A palette: 7 colours from color.scale, each in 5 shades from color.adjust
      const gridTop = okTop + band * 1.6
      label("color.scale + color.adjust", gridTop)
      const columns = color.scale([params.from, params.to], 7)
      const shades = [0.2, 0.1, 0, -0.1, -0.2]
      const cell = inner / columns.length
      const rowHeight = Math.min(cell, (height - gridTop - margin - band) / shades.length)

      columns.forEach((base, col) => {
        shades.forEach((l, row) => {
          context.fillStyle = color.toCss(color.adjust(base, { l }))
          context.fillRect(margin + col * cell, gridTop + row * rowHeight, cell + 0.5, rowHeight + 0.5)
        })
      })
    }
  },
})
