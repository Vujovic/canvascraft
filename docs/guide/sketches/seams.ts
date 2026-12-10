import { defineSketch } from "@canvascraft/core"

/** A fan of same-coloured wedges: every line you see between them is a seam. */
export const fan = (supersample: number) =>
  defineSketch({
    settings: { background: "#10131c", supersample },
    sketch:
      () =>
      ({ context, width, height }) => {
        const count = 36
        const radius = Math.min(width, height) * 0.42
        context.fillStyle = "#11edf8"
        for (let i = 0; i < count; i++) {
          context.beginPath()
          context.moveTo(width / 2, height / 2)
          context.arc(width / 2, height / 2, radius, (i / count) * Math.PI * 2, ((i + 1) / count) * Math.PI * 2)
          context.closePath()
          context.fill()
        }
      },
  })
