import { color, createRandom, defineSketch } from "@canvascraft/core"

export default defineSketch({
  settings: { background: "#0d0f1f" },
  sketch: (props) => {
    const { canvas } = props
    const random = createRandom("terrain")
    const levels = 24
    const palette = ["#3a2e6e", "#7b3f8c", "#d1477a", "#f48c5f", "#ffe29a"]

    // The pointer, from 0 to 1 across the canvas, or null when it's outside
    let pointer: [number, number] | null = null
    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer = [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height]
      props.requestRender() // the sketch isn't animated, so ask for a new frame
    }
    const onLeave = () => {
      pointer = null
      props.requestRender()
    }
    canvas.addEventListener("pointermove", onMove)
    canvas.addEventListener("pointerleave", onLeave)

    return {
      render: ({ context, width, height }) => {
        const size = Math.min(width, height)
        const step = size / 90 // grid spacing
        const cols = Math.ceil(width / step) + 1
        const rows = Math.ceil(height / step) + 1
        const hill = pointer && ([pointer[0] * width, pointer[1] * height] as const)

        // Height of the terrain at every grid point, plus a hill under the pointer
        const field: number[][] = []
        for (let j = 0; j < rows; j++) {
          const row: number[] = []
          for (let i = 0; i < cols; i++) {
            const x = i * step
            const y = j * step
            let h = random.noise2D(x / size, y / size, 1.3) * 0.6 + random.noise2D(x / size, y / size, 4) * 0.05
            if (hill) h += 0.4 * Math.exp(-((x - hill[0]) ** 2 + (y - hill[1]) ** 2) / (size * 0.12) ** 2)
            row.push(h)
          }
          field.push(row)
        }

        context.lineCap = "round"
        context.lineJoin = "round"

        for (let level = 0; level < levels; level++) {
          const t = level / (levels - 1)
          const threshold = -0.45 + t * 0.9
          context.strokeStyle = color.toCss(color.gradient(palette, t))
          context.lineWidth = size * (level % 4 === 0 ? 0.004 : 0.0017) // every fourth line bolder, like a real map
          context.beginPath()

          for (let j = 0; j < rows - 1; j++) {
            for (let i = 0; i < cols - 1; i++) {
              contourCell(context, field, i, j, step, threshold)
            }
          }
          context.stroke()
        }
      },
      unload: () => {
        canvas.removeEventListener("pointermove", onMove)
        canvas.removeEventListener("pointerleave", onLeave)
      },
    }
  },
})

/** Marching squares: draws where `threshold` crosses the cell between grid points (i, j) and (i + 1, j + 1). */
function contourCell(
  context: CanvasRenderingContext2D,
  field: number[][],
  i: number,
  j: number,
  step: number,
  threshold: number,
) {
  const a = field[j]![i]! // top left, then clockwise
  const b = field[j]![i + 1]!
  const c = field[j + 1]![i + 1]!
  const d = field[j + 1]![i]!
  const x = i * step
  const y = j * step

  // Where the threshold crosses each edge, found by linear interpolation
  const along = (from: number, to: number) => (threshold - from) / (to - from)
  const top = () => [x + along(a, b) * step, y] as const
  const right = () => [x + step, y + along(b, c) * step] as const
  const bottom = () => [x + along(d, c) * step, y + step] as const
  const left = () => [x, y + along(a, d) * step] as const

  const segment = (p: readonly [number, number], q: readonly [number, number]) => {
    context.moveTo(p[0], p[1])
    context.lineTo(q[0], q[1])
  }

  const corners = (a > threshold ? 8 : 0) | (b > threshold ? 4 : 0) | (c > threshold ? 2 : 0) | (d > threshold ? 1 : 0)
  switch (corners) {
    case 1:
    case 14:
      return segment(left(), bottom())
    case 2:
    case 13:
      return segment(bottom(), right())
    case 3:
    case 12:
      return segment(left(), right())
    case 4:
    case 11:
      return segment(top(), right())
    case 5:
      segment(left(), top())
      return segment(bottom(), right())
    case 6:
    case 9:
      return segment(top(), bottom())
    case 7:
    case 8:
      return segment(left(), top())
    case 10:
      segment(left(), bottom())
      return segment(top(), right())
  }
}
