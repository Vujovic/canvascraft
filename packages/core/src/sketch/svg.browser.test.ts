import { expect, it } from "vitest"
import { createSvgRecorder } from "./svg"
import { recordPath2D } from "./svg-path2d"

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

const drawCorners = (context: CanvasRenderingContext2D) => {
  context.fillStyle = "#2a9d8f"
  context.beginPath()
  context.roundRect(10, 10, 80, 60, [4, 30])
  context.roundRect(110, 10, 80, 60, [30, 0, 15])
  context.roundRect(10, 90, 80, 60, [{ x: 30, y: 10 }, 0, 20, 5])
  context.fill()

  context.save()
  context.translate(150, 140)
  context.rotate(0.3)
  context.strokeStyle = "#e76f51"
  context.lineWidth = 4
  context.beginPath()
  context.roundRect(30, 30, -70, -60, [40, 40, 0, 0])
  context.stroke()
  context.restore()
}

const drawPath2D = (context: CanvasRenderingContext2D) => {
  const leaf = new Path2D()
  leaf.moveTo(0, -40)
  leaf.quadraticCurveTo(35, 0, 0, 40)
  leaf.quadraticCurveTo(-35, 0, 0, -40)

  const ring = new Path2D()
  ring.arc(0, 0, 30, 0, Math.PI * 2)
  ring.arc(0, 0, 15, 0, Math.PI * 2)

  const both = new Path2D(ring)
  both.addPath(leaf, { a: 0.5, d: 0.5, e: 60 })

  context.fillStyle = "#2a9d8f"
  context.save()
  context.translate(60, 60)
  context.rotate(0.4)
  context.fill(both, "evenodd")
  context.restore()

  context.strokeStyle = "#e76f51"
  context.lineWidth = 4
  context.save()
  context.translate(140, 140)
  context.scale(1.4, 1.4)
  context.stroke(leaf)
  context.restore()
}

const drawClip = (context: CanvasRenderingContext2D) => {
  context.save()
  context.beginPath()
  context.arc(70, 70, 55, 0, Math.PI * 2)
  context.clip()
  context.fillStyle = "#2a9d8f"
  for (let x = 0; x < size; x += 16) context.fillRect(x, 0, 8, size)

  context.save()
  context.translate(70, 70)
  context.rotate(0.6)
  const window = new Path2D()
  window.rect(-30, -30, 60, 60)
  window.rect(-12, -12, 24, 24)
  context.clip(window, "evenodd")
  context.fillStyle = "#e76f51"
  context.fillRect(-100, -100, 200, 200)
  context.restore()

  context.strokeStyle = "#1d2d44"
  context.lineWidth = 6
  context.strokeRect(60, 60, 120, 120)
  context.restore()

  context.fillStyle = "#e9c46a"
  context.beginPath()
  context.arc(150, 150, 30, 0, Math.PI * 2)
  context.fill()
}

const drawShadows = (context: CanvasRenderingContext2D) => {
  context.fillStyle = "#e9c46a"
  context.shadowColor = "rgba(29, 45, 68, 0.8)"
  context.shadowBlur = 12
  context.shadowOffsetX = 6
  context.shadowOffsetY = 10
  context.fillRect(30, 30, 60, 60)

  context.save()
  context.translate(140, 70)
  context.rotate(0.5)
  context.shadowColor = "#e76f51"
  context.shadowBlur = 0
  context.shadowOffsetX = 8
  context.shadowOffsetY = 0
  context.strokeStyle = "#2a9d8f"
  context.lineWidth = 6
  context.strokeRect(-25, -25, 50, 50)
  context.restore()

  context.shadowColor = "#11edf8"
  context.shadowBlur = 20
  context.shadowOffsetX = 0
  context.shadowOffsetY = 0
  context.fillStyle = "#264653"
  context.beginPath()
  context.arc(100, 150, 25, 0, Math.PI * 2)
  context.fill()
}

const drawFilters = (context: CanvasRenderingContext2D) => {
  const filters = [
    "blur(3px)",
    "brightness(160%)",
    "contrast(40%)",
    "grayscale(80%)",
    "hue-rotate(120deg)",
    "invert(100%)",
    "opacity(0.4)",
    "saturate(300%)",
    "sepia(1)",
    "drop-shadow(4px 6px 3px #1d2d44)",
    "blur(2px) drop-shadow(-4px 4px 0 rgba(231, 111, 81, 0.8)) hue-rotate(0.5turn)",
    "none",
  ]
  filters.forEach((filter, i) => {
    const x = 10 + (i % 4) * 48
    const y = 10 + Math.floor(i / 4) * 62
    context.filter = filter
    context.shadowColor = i === 11 ? "#e76f51" : "transparent"
    context.shadowBlur = 6
    context.fillStyle = "#2a9d8f"
    context.fillRect(x, y, 30, 22)
    context.fillStyle = "#e9c46a"
    context.beginPath()
    context.arc(x + 15, y + 36, 11, 0, Math.PI * 2)
    context.fill()
  })
}

const drawBlends = (context: CanvasRenderingContext2D) => {
  const modes: GlobalCompositeOperation[] = [
    "multiply",
    "screen",
    "overlay",
    "darken",
    "lighten",
    "color-dodge",
    "color-burn",
    "hard-light",
    "soft-light",
    "difference",
    "exclusion",
    "hue",
    "saturation",
    "color",
    "luminosity",
  ]
  const background = context.createLinearGradient(0, 0, size, 0)
  background.addColorStop(0, "#264653")
  background.addColorStop(0.5, "#e9c46a")
  background.addColorStop(1, "#e76f51")
  context.fillStyle = background
  context.fillRect(0, 0, size, size)

  modes.forEach((mode, i) => {
    context.globalCompositeOperation = mode
    context.fillStyle = i % 2 ? "#2a9d8f" : "#8ab17d"
    context.beginPath()
    context.arc(25 + (i % 4) * 50, 25 + Math.floor(i / 4) * 50, 22, 0, Math.PI * 2)
    context.fill()
  })

  context.save()
  context.globalCompositeOperation = "source-over"
  context.beginPath()
  context.rect(150, 150, 40, 40)
  context.clip()
  context.globalCompositeOperation = "difference"
  context.fillStyle = "#ffffff"
  context.fillRect(140, 140, 40, 40)
  context.restore()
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
  const restore = recordPath2D()
  draw(context)
  restore()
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

it("draws roundRect with per-corner radii like the canvas", async () => {
  expect(await compare(drawCorners)).toBeLessThan(0.005)
})

it("draws Path2D shapes made during the render like the canvas", async () => {
  expect(await compare(drawPath2D)).toBeLessThan(0.005)
})

it("clips like the canvas", async () => {
  expect(await compare(drawClip)).toBeLessThan(0.005)
})

it("casts shadows like the canvas", async () => {
  expect(await compare(drawShadows)).toBeLessThan(0.005)
})

it("applies filters like the canvas", async () => {
  expect(await compare(drawFilters)).toBeLessThan(0.0002)
})

it("blends like the canvas", async () => {
  expect(await compare(drawBlends)).toBeLessThan(0.0002)
})

it("names Path2D shapes it can't read, and gives the real Path2D back", () => {
  const early = new Path2D()
  early.rect(0, 0, 10, 10)
  const recorder = createSvgRecorder(size, size, "px")
  const native = Path2D
  const restore = recordPath2D()
  recorder.context.fill(early)
  recorder.context.stroke(new Path2D("M0 0L10 10"))
  restore()

  expect(Path2D).toBe(native)
  expect(recorder.unsupported()).toEqual([
    { method: "fill(Path2D made outside render)", count: 1 },
    { method: "stroke(Path2D from an SVG string)", count: 1 },
  ])
})
