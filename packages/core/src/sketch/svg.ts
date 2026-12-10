import { parse } from "../utils/color"
import { dropShadow, parseFilter } from "./svg-filter"
import { apply, determinant, fmt, IDENTITY, invert, multiply, num, toMatrix } from "./svg-math"
import { recordedCalls } from "./svg-path2d"

import type { Unit } from "../units/units"
import type { Matrix, Point } from "./svg-math"

/** A canvas call that SVG can't draw, and how often the sketch made it. */
export interface UnsupportedCall {
  method: string
  count: number
}

/**
 * Thrown by an SVG export when the sketch draws something SVG can't hold, like an image. Nothing is downloaded.
 *
 * @example
 * try {
 *   await manager.exportFrame()
 * } catch (error) {
 *   if (error instanceof SvgExportError) console.log(error.unsupported) // [{ method: "drawImage", count: 3 }]
 * }
 */
export class SvgExportError extends Error {
  override name = "SvgExportError"

  constructor(
    /** Each call SVG can't draw, with how often the frame made it. */
    readonly unsupported: UnsupportedCall[],
    /** The recording frame it happened in, or `undefined` for a single export. */
    readonly frame?: number,
  ) {
    const list = unsupported.map(({ method, count }) => `${method} (${count}×)`)
    const calls = list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]
    const where = frame === undefined ? "" : ` at frame ${frame}`
    super(`[canvascraft] SVG export stopped${where}: ${calls} can't be drawn as SVG`)
  }
}

/** A stand-in 2D context that records what is drawn, and the SVG it adds up to. */
export interface SvgRecorder {
  /** Draw on this like on a canvas: paths, text and transforms become SVG elements. */
  context: CanvasRenderingContext2D
  /** The SVG document so far, sized `width` × `height` in real `units`, with `metadata` (like params JSON) inside a `<metadata>` element. */
  toSvg: (metadata?: string) => string
  /** The calls that were skipped because SVG can't draw them, like `drawImage`. Empty when everything made it. */
  unsupported: () => UnsupportedCall[]
}

/**
 * Creates an `SvgRecorder`. Internal: SVG export renders one frame with its context instead of the canvas's.
 * `canvasScale` is how many canvas pixels make one sketch unit, for shadows, which canvas measures in pixels.
 *
 * @example
 * const { context, toSvg } = createSvgRecorder(210, 297, "mm")
 * context.arc(105, 148.5, 50, 0, Math.PI * 2)
 * context.stroke()
 * toSvg() // <svg … width="210mm" height="297mm" viewBox="0 0 210 297"><path d="M155 148.5C…" …/></svg>
 */
export function createSvgRecorder(width: number, height: number, units: Unit, canvasScale = 1): SvgRecorder {
  const defs: string[] = []
  const clips: string[] = []
  const effects: string[] = []
  const elements: { svg: string; clip: string[] }[] = []
  const skipped = new Map<string, number>()
  const skip = (method: string) => skipped.set(method, (skipped.get(method) ?? 0) + 1)

  interface State {
    matrix: Matrix
    strokeStyle: Style
    fillStyle: Style
    lineWidth: number
    lineCap: CanvasLineCap
    lineJoin: CanvasLineJoin
    miterLimit: number
    lineDash: number[]
    lineDashOffset: number
    globalAlpha: number
    shadowBlur: number
    shadowColor: string
    shadowOffsetX: number
    shadowOffsetY: number
    filter: string
    globalCompositeOperation: GlobalCompositeOperation
    font: string
    textAlign: CanvasTextAlign
    textBaseline: CanvasTextBaseline
    clip: string[]
  }

  let state: State = {
    matrix: IDENTITY,
    strokeStyle: "#000000",
    fillStyle: "#000000",
    lineWidth: 1,
    lineCap: "butt",
    lineJoin: "miter",
    miterLimit: 10,
    lineDash: [],
    lineDashOffset: 0,
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: "rgba(0, 0, 0, 0)",
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: "none",
    globalCompositeOperation: "source-over",
    font: "10px sans-serif",
    textAlign: "start",
    textBaseline: "alphabetic",
    clip: [],
  }
  const stack: State[] = []

  let path: string[] = []
  let current: Point | undefined
  let subpathStart: Point | undefined

  const point = (x: number, y: number) => apply(state.matrix, x, y)

  const moveTo = (x: number, y: number) => {
    current = subpathStart = point(x, y)
    path.push(`M${fmt(current)}`)
  }

  const lineTo = (x: number, y: number) => {
    if (!current) return moveTo(x, y)
    current = point(x, y)
    path.push(`L${fmt(current)}`)
  }

  const curveTo = (c1: Point, c2: Point, end: Point) => {
    current = end
    path.push(`C${fmt(c1)} ${fmt(c2)} ${fmt(end)}`)
  }

  const ellipse = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    rotation: number,
    start: number,
    end: number,
    anticlockwise = false,
  ) => {
    const sweep = arcSweep(start, end, anticlockwise)
    const cos = Math.cos(rotation)
    const sin = Math.sin(rotation)
    const at = (t: number): Point => {
      const px = rx * Math.cos(t)
      const py = ry * Math.sin(t)
      return [x + px * cos - py * sin, y + px * sin + py * cos]
    }
    const tangent = (t: number): Point => {
      const dx = -rx * Math.sin(t)
      const dy = ry * Math.cos(t)
      return [dx * cos - dy * sin, dx * sin + dy * cos]
    }

    const [sx, sy] = at(start)
    lineTo(sx, sy)
    const segments = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9))
    const step = sweep / segments
    const k = (4 / 3) * Math.tan(step / 4)
    for (let i = 0; i < segments; i++) {
      const t0 = start + i * step
      const t1 = t0 + step
      const [x0, y0] = at(t0)
      const [x1, y1] = at(t1)
      const [dx0, dy0] = tangent(t0)
      const [dx1, dy1] = tangent(t1)
      curveTo(point(x0 + k * dx0, y0 + k * dy0), point(x1 - k * dx1, y1 - k * dy1), point(x1, y1))
    }
  }

  const arcTo = (x1: number, y1: number, x2: number, y2: number, radius: number) => {
    if (!current) return moveTo(x1, y1)
    const [x0, y0] = apply(invert(state.matrix), ...current)
    const v1: Point = [x0 - x1, y0 - y1]
    const v2: Point = [x2 - x1, y2 - y1]
    const l1 = Math.hypot(...v1)
    const l2 = Math.hypot(...v2)
    const cross = v1[0] * v2[1] - v1[1] * v2[0]
    if (radius === 0 || l1 === 0 || l2 === 0 || Math.abs(cross) < 1e-9 * l1 * l2) return lineTo(x1, y1)

    const angle = Math.acos((v1[0] * v2[0] + v1[1] * v2[1]) / (l1 * l2))
    const distance = radius / Math.tan(angle / 2)
    const t1: Point = [x1 + (v1[0] / l1) * distance, y1 + (v1[1] / l1) * distance]
    const t2: Point = [x1 + (v2[0] / l2) * distance, y1 + (v2[1] / l2) * distance]
    const side = cross > 0 ? 1 : -1
    const cx = t1[0] - (side * v1[1] * radius) / l1
    const cy = t1[1] + (side * v1[0] * radius) / l1
    const a1 = Math.atan2(t1[1] - cy, t1[0] - cx)
    const a2 = Math.atan2(t2[1] - cy, t2[0] - cx)
    ellipse(cx, cy, radius, radius, 0, a1, a2, cross > 0)
  }

  const rect = (x: number, y: number, w: number, h: number) => {
    moveTo(x, y)
    lineTo(x + w, y)
    lineTo(x + w, y + h)
    lineTo(x, y + h)
    closePath()
  }

  const roundRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    radii: number | DOMPointInit | Iterable<number | DOMPointInit> = 0,
  ) => {
    if (![x, y, w, h].every(Number.isFinite)) return
    let [tl, tr, br, bl] = cornerRadii(radii)
    if (w < 0) {
      x += w
      w = -w
      ;[tl, tr, br, bl] = [tr, tl, bl, br]
    }
    if (h < 0) {
      y += h
      h = -h
      ;[tl, tr, br, bl] = [bl, br, tr, tl]
    }
    const room = (length: number, a: number, b: number) => (a + b > 0 ? length / (a + b) : 1)
    const fit = Math.min(1, room(w, tl.x, tr.x), room(w, bl.x, br.x), room(h, tl.y, bl.y), room(h, tr.y, br.y))
    for (const corner of [tl, tr, br, bl]) {
      corner.x *= fit
      corner.y *= fit
    }
    const corner = (cx: number, cy: number, { x: rx, y: ry }: Corner, start: number, px: number, py: number) => {
      if (rx > 0 && ry > 0) ellipse(cx, cy, rx, ry, 0, start, start + Math.PI / 2)
      else lineTo(px, py)
    }
    moveTo(x + tl.x, y)
    corner(x + w - tr.x, y + tr.y, tr, -Math.PI / 2, x + w, y)
    corner(x + w - br.x, y + h - br.y, br, 0, x + w, y + h)
    corner(x + bl.x, y + h - bl.y, bl, Math.PI / 2, x, y + h)
    corner(x + tl.x, y + tl.y, tl, Math.PI, x, y)
    closePath()
  }

  const closePath = () => {
    if (!current) return
    path.push("Z")
    current = subpathStart
  }

  const beginPath = () => {
    path = []
    current = subpathStart = undefined
  }

  let gradients = 0

  const paint = (style: Style, baked = true) => {
    if (typeof style === "string") return attr(style)
    const id = `gradient-${++gradients}`
    const stops = style.stops.map(([offset, color]) => `<stop offset="${num(offset)}" stop-color="${attr(color)}"/>`)
    const kind = `${style.type}Gradient`
    const transform = (baked ? state.matrix : IDENTITY).map(num).join(" ")
    defs.push(
      `<${kind} id="${id}" gradientUnits="userSpaceOnUse" gradientTransform="matrix(${transform})" ${style.coords}>${stops.join("")}</${kind}>`,
    )
    return `url(#${id})`
  }

  const lineScale = () => Math.sqrt(Math.abs(determinant(state.matrix)))

  const strokeAttrs = (baked = true) => {
    const s = baked ? lineScale() : 1
    let attrs = ` stroke="${paint(state.strokeStyle, baked)}" stroke-width="${num(state.lineWidth * s)}"`
    if (state.lineCap !== "butt") attrs += ` stroke-linecap="${state.lineCap}"`
    if (state.lineJoin !== "miter") attrs += ` stroke-linejoin="${state.lineJoin}"`
    if (state.lineJoin === "miter" && state.miterLimit !== 4) attrs += ` stroke-miterlimit="${num(state.miterLimit)}"`
    if (state.lineDash.length) {
      attrs += ` stroke-dasharray="${state.lineDash.map((n) => num(n * s)).join(" ")}"`
      if (state.lineDashOffset) attrs += ` stroke-dashoffset="${num(state.lineDashOffset * s)}"`
    }
    return attrs
  }

  const filters = new Map<string, string>()

  const effect = () => {
    const { shadowBlur, shadowColor, shadowOffsetX, shadowOffsetY } = state
    const stages = parseFilter(state.filter, canvasScale) ?? []
    const color = parse(shadowColor)
    if (color[3] > 0 && (shadowBlur || shadowOffsetX || shadowOffsetY)) {
      const shadow = [shadowOffsetX, shadowOffsetY, shadowBlur / 2].map((n) => n / canvasScale)
      stages.push(dropShadow(shadow[0]!, shadow[1]!, shadow[2]!, color))
    }
    if (!stages.length) return ""
    const primitives = stages.map((stage, i) => stage(i ? `step-${i}` : "SourceGraphic", `step-${i + 1}`)).join("")
    let id = filters.get(primitives)
    if (!id) {
      id = `filter-${filters.size + 1}`
      filters.set(primitives, id)
      const region = `x="${num(-width)}" y="${num(-height)}" width="${num(width * 3)}" height="${num(height * 3)}"`
      effects.push(
        `<filter id="${id}" filterUnits="userSpaceOnUse" ${region} color-interpolation-filters="sRGB">${primitives}</filter>`,
      )
    }
    return ` filter="url(#${id})"`
  }

  const opacity = () => (state.globalAlpha < 1 ? ` opacity="${num(state.globalAlpha)}"` : "") + effect()

  const add = (svg: string) => {
    const blend = state.globalCompositeOperation
    if (blend === "source-over") return elements.push({ svg, clip: state.clip })
    const style = svg.includes(` style="`)
      ? svg.replace(` style="`, ` style="mix-blend-mode: ${blend}; `)
      : svg.replace(/^<(\w+)/, `<$1 style="mix-blend-mode: ${blend}"`)
    const clip = state.clip.at(-1)
    elements.push({ svg: clip ? style.replace(/^<(\w+)/, `<$1 clip-path="url(#${clip})"`) : style, clip: [] })
  }

  const clipTo = (d: string, rule?: CanvasFillRule) => {
    const id = `clip-${clips.length + 1}`
    const parent = state.clip.at(-1)
    const ruleAttr = rule === "evenodd" ? ` clip-rule="evenodd"` : ""
    const parentAttr = parent ? ` clip-path="url(#${parent})"` : ""
    clips.push(
      `<clipPath id="${id}" clipPathUnits="userSpaceOnUse"${parentAttr}><path d="${d || "M0 0Z"}"${ruleAttr}/></clipPath>`,
    )
    state.clip = [...state.clip, id]
  }

  const fillPath = (d: string, rule?: CanvasFillRule) => {
    const ruleAttr = rule === "evenodd" ? ` fill-rule="evenodd"` : ""
    add(`<path d="${d}" fill="${paint(state.fillStyle)}"${ruleAttr}${opacity()}/>`)
  }

  const strokePath = (d: string) => add(`<path d="${d}" fill="none"${strokeAttrs()}${opacity()}/>`)

  const aside = (draw: () => void) => {
    const saved = { path, current, subpathStart }
    beginPath()
    draw()
    const d = path.join("")
    ;({ path, current, subpathStart } = saved)
    return d
  }

  const trace = (shape: Path2D): string | undefined => {
    const calls = recordedCalls(shape)
    if (!calls) return "Path2D made outside render"
    for (const [method, args] of calls) {
      if (method === "svg") return "Path2D from an SVG string"
      if (method === "addPath") {
        const [other, transform] = args as [Path2D, DOMMatrix2DInit | undefined]
        const matrix = state.matrix
        if (transform) state.matrix = multiply(matrix, toMatrix(transform))
        const problem = trace(other)
        state.matrix = matrix
        if (problem) return problem
        continue
      }
      Reflect.apply(Reflect.get(context, method) as (...args: unknown[]) => void, context, args)
    }
    return undefined
  }

  const withShape = (method: string, shape: Path2D, draw: (d: string) => void) => {
    let problem: string | undefined
    const d = aside(() => (problem = trace(shape)))
    if (problem) skip(`${method}(${problem})`)
    else draw(d)
  }

  const fill = (shape?: Path2D | CanvasFillRule, rule?: CanvasFillRule) => {
    if (typeof shape === "object") return withShape("fill", shape, (d) => d && fillPath(d, rule))
    if (path.length) fillPath(path.join(""), shape)
  }

  const stroke = (shape?: Path2D) => {
    if (shape) return withShape("stroke", shape, (d) => d && strokePath(d))
    if (path.length) strokePath(path.join(""))
  }

  const clip = (shape?: Path2D | CanvasFillRule, rule?: CanvasFillRule) => {
    if (typeof shape === "object") return withShape("clip", shape, (d) => clipTo(d, rule))
    clipTo(path.join(""), shape)
  }

  const clearRect = (x: number, y: number, w: number, h: number) => {
    const [a, b] = point(x, y)
    const [c, d] = point(x + w, y + h)
    const [, skewY, skewX] = state.matrix
    const coversAll =
      !skewX &&
      !skewY &&
      Math.min(a, c) <= 0 &&
      Math.min(b, d) <= 0 &&
      Math.max(a, c) >= width &&
      Math.max(b, d) >= height
    if (coversAll) elements.length = defs.length = 0
    else skip("clearRect")
  }

  const anchors: Partial<Record<CanvasTextAlign, string>> = { center: "middle", end: "end", right: "end" }
  const baselines: Partial<Record<CanvasTextBaseline, string>> = {
    top: "text-before-edge",
    hanging: "hanging",
    middle: "middle",
    ideographic: "ideographic",
    bottom: "text-after-edge",
  }

  const text = (value: string, x: number, y: number, paintAttrs: string) => {
    const anchor = anchors[state.textAlign]
    const measured = state.textBaseline === "alphabetic" ? undefined : getMeasurer()?.measureText(value)
    const offset = measured ? -measured.alphabeticBaseline : 0
    const baseline = measured ? undefined : baselines[state.textBaseline]
    const attrs =
      `x="${num(x)}" y="${num(y + offset)}" transform="matrix(${state.matrix.map(num).join(" ")})" style="font: ${attr(state.font)}"` +
      (anchor ? ` text-anchor="${anchor}"` : "") +
      (baseline ? ` dominant-baseline="${baseline}"` : "")
    add(`<text ${attrs}${paintAttrs}${opacity()}>${attr(String(value))}</text>`)
  }

  let measurer: OffscreenCanvasRenderingContext2D | null | undefined
  const getMeasurer = () => {
    measurer ??= typeof OffscreenCanvas === "undefined" ? null : new OffscreenCanvas(1, 1).getContext("2d")
    if (measurer) {
      measurer.font = state.font
      measurer.textBaseline = state.textBaseline
    }
    return measurer
  }

  const measureText = (value: string) => {
    const measurer = getMeasurer()
    if (measurer) return measurer.measureText(value)
    skip("measureText")
    return { width: 0 } as TextMetrics
  }

  const context = {
    get strokeStyle() {
      return state.strokeStyle
    },
    set strokeStyle(value: Style) {
      state.strokeStyle = value
    },
    get fillStyle() {
      return state.fillStyle
    },
    set fillStyle(value: Style) {
      state.fillStyle = value
    },
    get lineWidth() {
      return state.lineWidth
    },
    set lineWidth(value: number) {
      if (value > 0 && Number.isFinite(value)) state.lineWidth = value
    },
    get lineCap() {
      return state.lineCap
    },
    set lineCap(value: CanvasLineCap) {
      state.lineCap = value
    },
    get lineJoin() {
      return state.lineJoin
    },
    set lineJoin(value: CanvasLineJoin) {
      state.lineJoin = value
    },
    get miterLimit() {
      return state.miterLimit
    },
    set miterLimit(value: number) {
      if (value > 0 && Number.isFinite(value)) state.miterLimit = value
    },
    get lineDashOffset() {
      return state.lineDashOffset
    },
    set lineDashOffset(value: number) {
      if (Number.isFinite(value)) state.lineDashOffset = value
    },
    get globalAlpha() {
      return state.globalAlpha
    },
    set globalAlpha(value: number) {
      if (value >= 0 && value <= 1) state.globalAlpha = value
    },
    get shadowBlur() {
      return state.shadowBlur
    },
    set shadowBlur(value: number) {
      if (value >= 0 && Number.isFinite(value)) state.shadowBlur = value
    },
    get shadowColor() {
      return state.shadowColor
    },
    set shadowColor(value: string) {
      try {
        parse(value)
        state.shadowColor = value
      } catch {
        skip("shadowColor")
      }
    },
    get globalCompositeOperation() {
      return state.globalCompositeOperation
    },
    set globalCompositeOperation(value: GlobalCompositeOperation) {
      if (value === "source-over" || BLEND_MODES.has(value)) state.globalCompositeOperation = value
      else skip("globalCompositeOperation")
    },
    get filter() {
      return state.filter
    },
    set filter(value: string) {
      if (parseFilter(value, canvasScale)) state.filter = value
      else skip("filter")
    },
    get shadowOffsetX() {
      return state.shadowOffsetX
    },
    set shadowOffsetX(value: number) {
      if (Number.isFinite(value)) state.shadowOffsetX = value
    },
    get shadowOffsetY() {
      return state.shadowOffsetY
    },
    set shadowOffsetY(value: number) {
      if (Number.isFinite(value)) state.shadowOffsetY = value
    },
    get font() {
      return state.font
    },
    set font(value: string) {
      state.font = value
    },
    get textAlign() {
      return state.textAlign
    },
    set textAlign(value: CanvasTextAlign) {
      state.textAlign = value
    },
    get textBaseline() {
      return state.textBaseline
    },
    set textBaseline(value: CanvasTextBaseline) {
      state.textBaseline = value
    },

    setLineDash: (segments: number[]) => {
      state.lineDash = segments.length % 2 ? [...segments, ...segments] : [...segments]
    },
    getLineDash: () => [...state.lineDash],

    save: () => void stack.push({ ...state }),
    restore: () => void (state = stack.pop() ?? state),

    translate: (x: number, y: number) => void (state.matrix = multiply(state.matrix, [1, 0, 0, 1, x, y])),
    scale: (x: number, y: number) => void (state.matrix = multiply(state.matrix, [x, 0, 0, y, 0, 0])),
    rotate: (angle: number) => {
      const cos = Math.cos(angle)
      const sin = Math.sin(angle)
      state.matrix = multiply(state.matrix, [cos, sin, -sin, cos, 0, 0])
    },
    transform: (a: number, b: number, c: number, d: number, e: number, f: number) =>
      void (state.matrix = multiply(state.matrix, [a, b, c, d, e, f])),
    setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) =>
      void (state.matrix = [a, b, c, d, e, f]),
    resetTransform: () => void (state.matrix = IDENTITY),
    getTransform: () => new DOMMatrix(state.matrix),

    beginPath,
    moveTo,
    lineTo,
    bezierCurveTo: (c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) => {
      if (!current) moveTo(c1x, c1y)
      curveTo(point(c1x, c1y), point(c2x, c2y), point(x, y))
    },
    quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => {
      if (!current) moveTo(cx, cy)
      current = point(x, y)
      path.push(`Q${fmt(point(cx, cy))} ${fmt(current)}`)
    },
    arc: (x: number, y: number, r: number, start: number, end: number, anticlockwise?: boolean) =>
      ellipse(x, y, r, r, 0, start, end, anticlockwise),
    ellipse,
    arcTo,
    rect,
    roundRect,
    closePath,
    fill,
    stroke,
    clip,
    fillRect: (x: number, y: number, w: number, h: number) => fillPath(aside(() => rect(x, y, w, h))),
    strokeRect: (x: number, y: number, w: number, h: number) => strokePath(aside(() => rect(x, y, w, h))),
    clearRect,

    fillText: (value: string, x: number, y: number) => text(value, x, y, ` fill="${paint(state.fillStyle, false)}"`),
    strokeText: (value: string, x: number, y: number) => text(value, x, y, ` fill="none"${strokeAttrs(false)}`),
    measureText,

    createLinearGradient: (x0: number, y0: number, x1: number, y1: number) =>
      gradient("linear", `x1="${num(x0)}" y1="${num(y0)}" x2="${num(x1)}" y2="${num(y1)}"`),
    createRadialGradient: (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) =>
      gradient(
        "radial",
        `fx="${num(x0)}" fy="${num(y0)}" fr="${num(r0)}" cx="${num(x1)}" cy="${num(y1)}" r="${num(r1)}"`,
      ),
  }

  const proxy = new Proxy(context, {
    get: (target, key, receiver) => {
      if (typeof key === "string" && !(key in target) && UNSUPPORTED_METHODS.has(key)) {
        return () => skip(key)
      }
      return Reflect.get(target, key, receiver) as unknown
    },
    set: (target, key, value, receiver) => {
      if (typeof key === "string" && !(key in target)) {
        if (!PIXEL_ONLY.has(key)) skip(key)
        return true
      }
      return Reflect.set(target, key, value, receiver)
    },
  })

  const toSvg = (metadata?: string) => {
    const size = (n: number) => (units === "px" ? num(n) : `${num(n)}${units}`)
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size(width)}" height="${size(height)}" viewBox="0 0 ${num(width)} ${num(height)}">`,
      ...(metadata === undefined ? [] : [`<metadata id="canvascraft-params">${escapeText(metadata)}</metadata>`]),
      ...(defs.length || clips.length || effects.length ? ["<defs>", ...defs, ...clips, ...effects, "</defs>"] : []),
      ...grouped(elements),
      "</svg>",
    ].join("\n")
  }

  const unsupported = () => [...skipped].map(([method, count]) => ({ method, count }))

  return { context: proxy as unknown as CanvasRenderingContext2D, toSvg, unsupported }
}

/**
 * Sends everything drawn on `target` to `recorder` instead, until the returned function is called. Internal: this way
 * a sketch that kept `context` from setup is recorded too, not just one that reads it from the render props.
 * SVG export redirects to its recorder, and supersampling to its larger hidden canvas.
 */
export function redirectContext(target: CanvasRenderingContext2D, recorder: CanvasRenderingContext2D): () => void {
  const prototype = CanvasRenderingContext2D.prototype
  const keys = Object.getOwnPropertyNames(prototype).filter((key) => key !== "constructor" && key !== "canvas")
  const bound = new WeakMap<object, unknown>()

  const bind = (method: (...args: unknown[]) => unknown) => {
    if (!bound.has(method)) bound.set(method, method.bind(recorder))
    return bound.get(method)
  }

  for (const key of keys) {
    Object.defineProperty(target, key, {
      configurable: true,
      get: () => {
        const value = Reflect.get(recorder, key) as unknown
        if (typeof value === "function") return bind(value as (...args: unknown[]) => unknown)
        if (value !== undefined) return value
        const original = Reflect.get(prototype, key, target) as unknown
        return typeof original === "function" ? original.bind(target) : original
      },
      set: (value: unknown) => Reflect.set(recorder, key, value),
    })
  }

  return () => {
    for (const key of keys) Reflect.deleteProperty(target, key)
  }
}

const grouped = (elements: { svg: string; clip: string[] }[]) => {
  const lines: string[] = []
  let open: string[] = []
  for (const { svg, clip } of elements) {
    let shared = 0
    while (shared < open.length && open[shared] === clip[shared]) shared++
    for (let i = open.length; i > shared; i--) lines.push("</g>")
    for (const id of clip.slice(shared)) lines.push(`<g clip-path="url(#${id})">`)
    open = clip
    lines.push(svg)
  }
  return [...lines, ...open.map(() => "</g>")]
}

interface Gradient {
  type: "linear" | "radial"
  coords: string
  stops: [offset: number, color: string][]
  addColorStop: (offset: number, color: string) => void
}

type Style = string | Gradient

const gradient = (type: Gradient["type"], coords: string): Gradient => {
  const stops: Gradient["stops"] = []
  return { type, coords, stops, addColorStop: (offset, color) => void stops.push([offset, color]) }
}

const UNSUPPORTED_METHODS = new Set([
  "drawImage",
  "getImageData",
  "putImageData",
  "createImageData",
  "createPattern",
  "createConicGradient",
  "isPointInPath",
  "isPointInStroke",
  "drawFocusIfNeeded",
  "reset",
])

const PIXEL_ONLY = new Set(["imageSmoothingEnabled", "imageSmoothingQuality", "textRendering", "fontKerning"])

const BLEND_MODES = new Set<string>([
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
])

interface Corner {
  x: number
  y: number
}

type Corners = [topLeft: Corner, topRight: Corner, bottomRight: Corner, bottomLeft: Corner]

const cornerRadii = (radii: number | DOMPointInit | Iterable<number | DOMPointInit>): Corners => {
  const list = typeof radii === "number" || !(Symbol.iterator in radii) ? [radii] : [...radii]
  const corners = list.map((radius) => {
    const corner = typeof radius === "number" ? { x: radius, y: radius } : { x: radius.x ?? 0, y: radius.y ?? 0 }
    if (corner.x < 0 || corner.y < 0) throw new RangeError("[canvascraft] roundRect radii can't be negative")
    return corner
  })
  const first = corners[0]
  if (!first || corners.length > 4) throw new RangeError("[canvascraft] roundRect takes 1 to 4 radii")
  const [, second = first, third = first, fourth = second] = corners
  return [{ ...first }, { ...second }, { ...third }, { ...fourth }]
}

const arcSweep = (start: number, end: number, anticlockwise: boolean) => {
  const TAU = Math.PI * 2
  const turn = (angle: number) => ((angle % TAU) + TAU) % TAU
  if (anticlockwise) return start - end >= TAU ? -TAU : -turn(start - end)
  return end - start >= TAU ? TAU : turn(end - start)
}

const escapeText = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

const attr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
