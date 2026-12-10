import type { Point } from "./geometry"

/** Options for `textToPoints`. Position and alignment work like `fillText` with `textAlign` and `textBaseline`. */
export interface TextToPointsOptions {
  /** A CSS font, in your sketch units: `"bold 200px sans-serif"`. Load web fonts first. */
  font: string
  /** The distance between points. Smaller gives more points. Default: `4`. */
  spacing?: number
  /** Where the text goes, like `fillText(text, x, y)`. Default: `0`. */
  x?: number
  /** Where the text goes, like `fillText(text, x, y)`. Default: `0`. */
  y?: number
  /** Horizontal alignment around `x`. Default: `"start"`. */
  align?: CanvasTextAlign
  /** Vertical alignment around `y`. Default: `"alphabetic"`. */
  baseline?: CanvasTextBaseline
}

/**
 * Points on an even grid that fill the shape of `text`, for particles, dots or hatching made of letters.
 * Web fonts must be loaded first, e.g. with `await document.fonts.load(font)` in setup.
 *
 * @example
 * const points = textToPoints("Hello", {
 *   font: "bold 240px sans-serif",
 *   x: width / 2,
 *   y: height / 2,
 *   align: "center",
 *   baseline: "middle",
 * })
 * for (const [x, y] of points) context.fillRect(x - 1, y - 1, 2, 2)
 */
export function textToPoints(text: string, options: TextToPointsOptions): Point[] {
  const { font, spacing = 4, x = 0, y = 0, align = "start", baseline = "alphabetic" } = options
  if (!(spacing > 0)) throw new Error(`[canvascraft] textToPoints() needs a spacing above 0, got ${spacing}`)
  if (text === "") return []

  const canvas = new OffscreenCanvas(1, 1)
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) throw new Error("[canvascraft] textToPoints() couldn't create a 2D canvas")
  const setup = () => {
    context.font = font
    context.textAlign = align
    context.textBaseline = baseline
  }
  setup()
  const metrics = context.measureText(text)
  const left = Math.floor((x - metrics.actualBoundingBoxLeft) / spacing) - 1
  const top = Math.floor((y - metrics.actualBoundingBoxAscent) / spacing) - 1
  const right = Math.ceil((x + metrics.actualBoundingBoxRight) / spacing) + 1
  const bottom = Math.ceil((y + metrics.actualBoundingBoxDescent) / spacing) + 1
  const columns = right - left
  const rows = bottom - top

  canvas.width = columns
  canvas.height = rows
  setup()
  context.scale(1 / spacing, 1 / spacing)
  context.translate(-left * spacing, -top * spacing)
  context.fillText(text, x, y)

  const { data } = context.getImageData(0, 0, columns, rows)
  const points: Point[] = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      if (data[(row * columns + column) * 4 + 3]! >= 128) {
        points.push([(left + column + 0.5) * spacing, (top + row + 0.5) * spacing])
      }
    }
  }
  return points
}
