import { describe, expect, it } from "vitest"
import { createSvgRecorder } from "./svg"

const toSvgBody = (svg: string) => svg.slice(svg.indexOf("</defs>") + 7).replace(/\n/g, "")

const paths = (svg: string) => [...svg.matchAll(/<path [^>]*>/g)].map(([tag]) => tag)

describe("createSvgRecorder", () => {
  it("sizes the SVG in real units, with the viewBox in sketch units", () => {
    expect(createSvgRecorder(210, 297, "mm").toSvg()).toContain(`width="210mm" height="297mm" viewBox="0 0 210 297"`)
    expect(createSvgRecorder(1920, 1080, "px").toSvg()).toContain(`width="1920" height="1080"`)
  })

  it("writes metadata, escaped, before the drawing", () => {
    const svg = createSvgRecorder(10, 10, "px").toSvg(`{"text": "<a & b>"}`)
    expect(svg.split("\n")[1]).toBe(`<metadata id="canvascraft-params">{"text": "&lt;a &amp; b&gt;"}</metadata>`)
  })

  it("turns lines into a path and fills or strokes it", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.moveTo(10, 10)
    context.lineTo(20.12345, 10)
    context.closePath()
    context.fillStyle = "red"
    context.fill()
    context.lineWidth = 2
    context.stroke()

    expect(paths(toSvg())).toEqual([
      `<path d="M10 10L20.123 10Z" fill="red"/>`,
      `<path d="M10 10L20.123 10Z" fill="none" stroke="#000000" stroke-width="2" stroke-miterlimit="10"/>`,
    ])
  })

  it("bakes transforms into the points and scales the line width", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.save()
    context.translate(50, 50)
    context.scale(2, 2)
    context.beginPath()
    context.moveTo(0, 0)
    context.lineTo(10, 0)
    context.stroke()
    context.restore()
    context.beginPath()
    context.moveTo(0, 0)
    context.lineTo(10, 0)
    context.stroke()

    expect(paths(toSvg())).toEqual([
      `<path d="M50 50L70 50" fill="none" stroke="#000000" stroke-width="2" stroke-miterlimit="10"/>`,
      `<path d="M0 0L10 0" fill="none" stroke="#000000" stroke-width="1" stroke-miterlimit="10"/>`,
    ])
  })

  it("splits a full circle into four curves", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.arc(50, 50, 10, 0, Math.PI * 2)
    context.fill()
    expect(paths(toSvg())[0]).toMatch(/^<path d="M60 50(C[^C]+){4}"/)
  })

  it("escapes colours in attributes", () => {
    const { context, toSvg } = createSvgRecorder(10, 10, "px")
    context.fillStyle = `"><script>`
    context.rect(0, 0, 1, 1)
    context.fill()
    expect(toSvg()).not.toContain("<script>")
  })
})

describe("styles and text", () => {
  it("writes line styles, alpha and dashes, repeating an odd dash list", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    Object.assign(context, { lineCap: "round", lineJoin: "bevel", globalAlpha: 0.5 })
    context.setLineDash([4, 2, 1])
    context.strokeRect(0, 0, 10, 10)
    expect(paths(toSvg())[0]).toBe(
      `<path d="M0 0L10 0L10 10L0 10Z" fill="none" stroke="#000000" stroke-width="1" stroke-linecap="round" stroke-linejoin="bevel" stroke-dasharray="4 2 1 4 2 1" opacity="0.5"/>`,
    )
  })

  it("keeps the current path through fillRect", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.moveTo(0, 0)
    context.lineTo(5, 5)
    context.fillRect(10, 10, 1, 1)
    context.stroke()
    expect(paths(toSvg())[1]).toContain(`d="M0 0L5 5"`)
  })

  it("turns gradients into defs that follow the transform", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    const gradient = context.createLinearGradient(0, 0, 10, 0)
    gradient.addColorStop(0, "red")
    gradient.addColorStop(1, "blue")
    context.fillStyle = gradient
    context.translate(5, 0)
    context.fillRect(0, 0, 10, 10)

    const svg = toSvg()
    expect(svg).toContain(
      `<linearGradient id="gradient-1" gradientUnits="userSpaceOnUse" gradientTransform="matrix(1 0 0 1 5 0)" x1="0" y1="0" x2="10" y2="0">`,
    )
    expect(svg).toContain(`fill="url(#gradient-1)"`)
  })

  it("writes text with its font, alignment and transform", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.font = "12px serif"
    context.textAlign = "center"
    context.textBaseline = "middle"
    context.translate(10, 0)
    context.fillText("a < b", 50, 50)
    expect(toSvg()).toContain(
      `<text x="50" y="50" transform="matrix(1 0 0 1 10 0)" style="font: 12px serif" text-anchor="middle" dominant-baseline="middle" fill="#000000">a &lt; b</text>`,
    )
  })

  it("rounds each corner of a roundRect on its own", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.roundRect(0, 0, 40, 20, [0, 10, 0, 0])
    context.fill()
    expect(paths(toSvg())[0]).toMatch(/^<path d="M0 0L30 0C[^C]+L40 20L0 20L0 0Z"/)
  })

  it("shrinks roundRect radii that don't fit, like the canvas", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.roundRect(0, 0, 20, 20, [20, 20, 0, 0])
    context.fill()
    expect(paths(toSvg())[0]).toMatch(/^<path d="M10 0L10 0C[^C]+L20 20L0 20L0 10C/)
  })

  it("rejects negative or too many roundRect radii, like the canvas", () => {
    const { context } = createSvgRecorder(100, 100, "px")
    expect(() => context.roundRect(0, 0, 10, 10, [-1])).toThrow(RangeError)
    expect(() => context.roundRect(0, 0, 10, 10, [1, 2, 3, 4, 5])).toThrow(RangeError)
    expect(() => context.roundRect(0, 0, 10, 10, [])).toThrow(RangeError)
  })

  it("clips what comes next until restore, nesting clips that add up", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.save()
    context.rect(0, 0, 50, 50)
    context.clip()
    context.fillRect(0, 0, 100, 100)
    context.beginPath()
    context.rect(10, 10, 10, 10)
    context.clip("evenodd")
    context.fillRect(0, 0, 100, 100)
    context.restore()
    context.fillRect(0, 0, 100, 100)

    const svg = toSvg()
    expect(svg).toContain(
      `<clipPath id="clip-1" clipPathUnits="userSpaceOnUse"><path d="M0 0L50 0L50 50L0 50Z"/></clipPath>`,
    )
    expect(svg).toContain(`<path d="M10 10L20 10L20 20L10 20Z" clip-rule="evenodd"/>`)
    const body = svg
      .slice(svg.indexOf("</defs>") + 7)
      .replace(/<path [^>]*>/g, "<path/>")
      .replace(/\n/g, "")
    expect(body).toBe(`<g clip-path="url(#clip-1)"><path/><g clip-path="url(#clip-2)"><path/></g></g><path/></svg>`)
  })

  it("turns shadows into a shared filter, measured in canvas pixels", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px", 2)
    context.fillRect(0, 0, 10, 10)
    context.shadowColor = "rgba(0, 0, 0, 0.5)"
    context.shadowBlur = 8
    context.shadowOffsetY = 4
    context.fillRect(0, 0, 10, 10)
    context.strokeRect(0, 0, 10, 10)
    context.shadowColor = "transparent"
    context.fillRect(0, 0, 10, 10)

    const svg = toSvg()
    expect(svg.match(/<filter /g)).toHaveLength(1)
    expect(svg).toContain(
      `<feGaussianBlur in="SourceGraphic" stdDeviation="2"/><feOffset dx="0" dy="2" result="step-1-offset"/>`,
    )
    expect(svg).toContain(`<feFlood flood-color="#000000" flood-opacity="0.5"/>`)
    expect(paths(svg).map((tag) => tag.includes(`filter="url(#filter-1)"`))).toEqual([false, true, true, false])
  })

  it("chains filter functions into one SVG filter", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px", 2)
    context.filter = "blur(4px) grayscale(50%) drop-shadow(2px 4px 6px rgba(0, 0, 0, 0.5))"
    context.fillRect(0, 0, 10, 10)

    const filter = /<filter [^>]*>(.*)<\/filter>/.exec(toSvg())?.[1]
    expect(filter?.match(/<fe[A-Za-z]+ /g)).toEqual([
      "<feGaussianBlur ",
      "<feColorMatrix ",
      "<feGaussianBlur ",
      "<feOffset ",
      "<feFlood ",
      "<feComposite ",
      "<feMerge ",
      "<feMergeNode ",
      "<feMergeNode ",
    ])
    expect(filter).toContain(`<feGaussianBlur in="SourceGraphic" stdDeviation="2" result="step-1"/>`)
    expect(filter).toContain(`<feColorMatrix in="step-1" type="matrix"`)
    expect(filter).toContain(`<feOffset dx="1" dy="2" result="step-3-offset"/>`)
  })

  it("counts filters it can't read, keeping the last good one", () => {
    const recorder = createSvgRecorder(100, 100, "px")
    const context = recorder.context
    context.filter = "brightness(150%)"
    for (const filter of ["url(#glow)", "blur(1em)", "blur(2px", "sharpen(2)", "blur(-1px)"]) context.filter = filter
    expect(context.filter).toBe("brightness(150%)")
    expect(recorder.unsupported()).toEqual([{ method: "filter", count: 5 }])
  })

  it("turns blend modes into mix-blend-mode, clipping blended shapes on their own", () => {
    const recorder = createSvgRecorder(100, 100, "px")
    const context = recorder.context
    context.globalCompositeOperation = "multiply"
    context.fillRect(0, 0, 10, 10)
    context.fillText("hi", 5, 5)
    context.rect(0, 0, 50, 50)
    context.clip()
    context.rect(0, 0, 20, 20)
    context.clip()
    context.fillRect(0, 0, 10, 10)
    context.globalCompositeOperation = "destination-out"
    context.globalCompositeOperation = "source-over"
    context.fillRect(0, 0, 10, 10)

    const svg = toSvgBody(recorder.toSvg())
    expect(svg).toContain(`<path style="mix-blend-mode: multiply" d="M0 0L10 0L10 10L0 10Z" fill="#000000"/>`)
    expect(svg).toContain(
      `<text x="5" y="5" transform="matrix(1 0 0 1 0 0)" style="mix-blend-mode: multiply; font: 10px sans-serif"`,
    )
    expect(svg).toContain(`<path clip-path="url(#clip-2)" style="mix-blend-mode: multiply" d="M0 0`)
    expect(svg).toContain(`<g clip-path="url(#clip-1)"><g clip-path="url(#clip-2)"><path d="M0 0`)
    expect(recorder.toSvg()).toContain(`<clipPath id="clip-2" clipPathUnits="userSpaceOnUse" clip-path="url(#clip-1)">`)
    expect(recorder.unsupported()).toEqual([{ method: "globalCompositeOperation", count: 1 }])
  })

  it("clears everything with a clearRect over the whole canvas", () => {
    const { context, toSvg } = createSvgRecorder(100, 100, "px")
    context.fillRect(0, 0, 10, 10)
    context.clearRect(0, 0, 100, 100)
    context.fillRect(0, 0, 5, 5)
    expect(paths(toSvg())).toHaveLength(1)
  })
})

describe("unsupported calls", () => {
  it("counts them by name instead of failing", () => {
    const recorder = createSvgRecorder(100, 100, "px")
    const context = recorder.context
    context.drawImage({} as CanvasImageSource, 0, 0)
    context.drawImage({} as CanvasImageSource, 0, 0)
    context.createConicGradient(0, 0, 0)
    context.fill({} as Path2D)
    context.clearRect(0, 0, 10, 10)

    expect(recorder.unsupported()).toEqual([
      { method: "drawImage", count: 2 },
      { method: "createConicGradient", count: 1 },
      { method: "fill(Path2D made outside render)", count: 1 },
      { method: "clearRect", count: 1 },
    ])
  })

  it("counts properties only when they would change the picture", () => {
    const recorder = createSvgRecorder(100, 100, "px")
    Object.assign(recorder.context, { shadowBlur: 0, imageSmoothingEnabled: false, filter: "none" })
    expect(recorder.unsupported()).toEqual([])
    Object.assign(recorder.context, { globalCompositeOperation: "xor", filter: "url(#glow)" })
    expect(recorder.unsupported()).toEqual([
      { method: "globalCompositeOperation", count: 1 },
      { method: "filter", count: 1 },
    ])
  })
})
