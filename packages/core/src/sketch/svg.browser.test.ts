import { expect, it } from "vitest"
import { createSvgRecorder } from "./svg"

const size = 200

const draw = (context: CanvasRenderingContext2D) => {
  context.lineWidth = 3
  context.strokeStyle = "#1d2d44"
  context.beginPath()
  context.arc(40, 40, 25, 0.3, 4, true)
  context.ellipse(140, 40, 40, 15, 0.5, 0, Math.PI * 1.5)
  context.stroke()

  context.save()
  context.translate(60, 130)
  context.rotate(0.4)
  context.scale(1.5, 0.8)
  context.fillStyle = "#e76f51"
  context.beginPath()
  context.moveTo(-30, -30)
  context.arcTo(30, -30, 30, 30, 15)
  context.arcTo(30, 30, -30, 30, 10)
  context.quadraticCurveTo(-50, 30, -30, -30)
  context.closePath()
  context.fill()
  context.restore()

  context.fillStyle = "#2a9d8f"
  context.beginPath()
  context.rect(110, 100, 70, 70)
  context.moveTo(150, 120)
  context.bezierCurveTo(190, 130, 100, 160, 130, 150)
  context.arc(145, 135, 12, 0, Math.PI * 2)
  context.fill("evenodd")
}

const drawStyles = (context: CanvasRenderingContext2D) => {
  context.save()
  context.translate(20, 10)
  context.scale(1.2, 1.2)

  const linear = context.createLinearGradient(0, 0, 100, 0)
  linear.addColorStop(0, "#e76f51")
  linear.addColorStop(1, "#2a9d8f")
  context.fillStyle = linear
  context.fillRect(0, 0, 100, 30)

  const radial = context.createRadialGradient(40, 70, 5, 50, 70, 30)
  radial.addColorStop(0, "#ffffff")
  radial.addColorStop(1, "#1d2d44")
  context.fillStyle = radial
  context.beginPath()
  context.roundRect(10, 40, 80, 60, 12)
  context.fill()

  context.globalAlpha = 0.5
  context.strokeStyle = "#e9c46a"
  context.lineWidth = 8
  context.lineCap = "round"
  context.lineJoin = "round"
  context.setLineDash([12, 6])
  context.strokeRect(5, 5, 130, 100)
  context.restore()

  context.fillStyle = "#264653"
  context.font = "bold 24px sans-serif"
  context.textAlign = "center"
  context.textBaseline = "middle"
  context.fillText("canvascraft", 100, 170)
}

const pixels = (source: CanvasImageSource) => {
  const canvas = new OffscreenCanvas(size, size)
  const context = canvas.getContext("2d")!
  context.drawImage(source, 0, 0, size, size)
  return context.getImageData(0, 0, size, size).data
}

const compare = async (draw: (context: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  const real = canvas.getContext("2d")!
  real.fillStyle = "#ffffff"
  real.fillRect(0, 0, size, size)
  draw(real)

  const { context, toSvg } = createSvgRecorder(size, size, "px")
  draw(context)
  const svg = toSvg().replace(">", `><rect width="${size}" height="${size}" fill="#ffffff"/>`)
  const image = new Image()
  image.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
  await image.decode()

  const expected = pixels(canvas)
  const actual = pixels(image)
  let different = 0
  for (let i = 0; i < expected.length; i += 4) {
    const delta = Math.max(...[0, 1, 2].map((c) => Math.abs(expected[i + c]! - actual[i + c]!)))
    if (delta > 64) different++
  }
  return different / (size * size)
}

it("draws paths and transforms like the canvas", async () => {
  expect(await compare(draw)).toBeLessThan(0.005)
})

it("draws styles, gradients, rectangles and text like the canvas", async () => {
  expect(await compare(drawStyles)).toBeLessThan(0.01)
})
