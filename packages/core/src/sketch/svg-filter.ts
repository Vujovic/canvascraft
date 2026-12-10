import { parse, toHex } from "../utils/color"
import { num } from "./svg-math"

import type { Rgba } from "../utils/color"

/** One step of an SVG filter: its primitives, reading `input` and naming their output `result`. */
export type Stage = (input: string, result: string) => string

const transfer = (input: string, result: string, channels: string, func: string) =>
  `<feComponentTransfer in="${input}" result="${result}">${[...channels].map((c) => `<feFunc${c} ${func}/>`).join("")}</feComponentTransfer>`

const colorMatrix = (rows: number[][], amount: number): Stage => {
  const rest = 1 - Math.min(amount, 1)
  const values = rows.map(([base, change]) => num(base! + change! * rest))
  const matrix = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => values[i]!)
  const text = `${matrix.slice(0, 3).join(" ")} 0 0 ${matrix.slice(3, 6).join(" ")} 0 0 ${matrix.slice(6).join(" ")} 0 0 0 0 0 1 0`
  return (input, result) => `<feColorMatrix in="${input}" type="matrix" values="${text}" result="${result}"/>`
}

const GRAYSCALE = [
  [0.2126, 0.7874],
  [0.7152, -0.7152],
  [0.0722, -0.0722],
  [0.2126, -0.2126],
  [0.7152, 0.2848],
  [0.0722, -0.0722],
  [0.2126, -0.2126],
  [0.7152, -0.7152],
  [0.0722, 0.9278],
]

const SEPIA = [
  [0.393, 0.607],
  [0.769, -0.769],
  [0.189, -0.189],
  [0.349, -0.349],
  [0.686, 0.314],
  [0.168, -0.168],
  [0.272, -0.272],
  [0.534, -0.534],
  [0.131, 0.869],
]

/** A shadow stage: the input blurred by `deviation`, moved by `dx`, `dy` and painted in `color`, under the input. */
export const dropShadow =
  (dx: number, dy: number, deviation: number, [r, g, b, alpha]: Rgba): Stage =>
  (input, result) =>
    `<feGaussianBlur in="${input}" stdDeviation="${num(deviation)}"/>` +
    `<feOffset dx="${num(dx)}" dy="${num(dy)}" result="${result}-offset"/>` +
    `<feFlood flood-color="${toHex([r, g, b, 1])}"${alpha < 1 ? ` flood-opacity="${num(alpha)}"` : ""}/>` +
    `<feComposite in2="${result}-offset" operator="in" result="${result}-shadow"/>` +
    `<feMerge result="${result}"><feMergeNode in="${result}-shadow"/><feMergeNode in="${input}"/></feMerge>`

const readAmount = (text = "1") => {
  const match = /^(\d*\.?\d+)(%?)$/.exec(text)
  return match ? Number(match[1]) / (match[2] ? 100 : 1) : undefined
}

const readLength = (text = "0") => {
  const match = /^(-?\d*\.?\d+)(px)?$/.exec(text)
  return match && (match[2] || Number(match[1]) === 0) ? Number(match[1]) : undefined
}

const ANGLE_UNITS: Record<string, number> = { deg: 1, rad: 180 / Math.PI, grad: 0.9, turn: 360 }

const readAngle = (text = "0") => {
  const match = /^(-?\d*\.?\d+)(deg|rad|grad|turn)?$/.exec(text)
  const unit = match?.[2]
  if (!match || (!unit && Number(match[1]) !== 0)) return undefined
  return Number(match[1]) * (unit ? ANGLE_UNITS[unit]! : 1)
}

const splitArgs = (text: string) => text.match(/[^\s(]+(\([^()]*\))?/g) ?? []

const filterStage = (name: string, args: string, scale: number): Stage | undefined => {
  const [first, ...rest] = splitArgs(args)
  if (name === "drop-shadow") {
    const lengths: number[] = []
    const colors: string[] = []
    for (const part of [first, ...rest]) {
      const length = part === undefined ? undefined : readLength(part)
      if (length !== undefined) lengths.push(length)
      else if (part !== undefined) colors.push(part)
    }
    if (lengths.length < 2 || lengths.length > 3 || colors.length > 1) return undefined
    let color: Rgba
    try {
      color = parse(colors[0] ?? "black")
    } catch {
      return undefined
    }
    const [dx, dy, blur = 0] = lengths.map((n) => n / scale)
    return dropShadow(dx!, dy!, blur, color)
  }
  if (rest.length) return undefined
  if (name === "blur") {
    const length = readLength(first)
    if (length === undefined || length < 0) return undefined
    return (input, result) => `<feGaussianBlur in="${input}" stdDeviation="${num(length / scale)}" result="${result}"/>`
  }
  if (name === "hue-rotate") {
    const angle = readAngle(first)
    if (angle === undefined) return undefined
    return (input, result) =>
      `<feColorMatrix in="${input}" type="hueRotate" values="${num(angle)}" result="${result}"/>`
  }
  const amount = readAmount(first)
  if (amount === undefined) return undefined
  const capped = Math.min(amount, 1)
  switch (name) {
    case "brightness":
      return (input, result) => transfer(input, result, "RGB", `type="linear" slope="${num(amount)}"`)
    case "contrast":
      return (input, result) =>
        transfer(input, result, "RGB", `type="linear" slope="${num(amount)}" intercept="${num(0.5 - amount / 2)}"`)
    case "invert":
      return (input, result) =>
        transfer(input, result, "RGB", `type="table" tableValues="${num(capped)} ${num(1 - capped)}"`)
    case "opacity":
      return (input, result) => transfer(input, result, "A", `type="table" tableValues="0 ${num(capped)}"`)
    case "saturate":
      return (input, result) =>
        `<feColorMatrix in="${input}" type="saturate" values="${num(amount)}" result="${result}"/>`
    case "grayscale":
      return colorMatrix(GRAYSCALE, amount)
    case "sepia":
      return colorMatrix(SEPIA, amount)
  }
  return undefined
}

/** Reads a canvas `filter` string into SVG filter stages, with lengths in canvas pixels divided by `scale`. `undefined` when SVG can't draw it. */
export const parseFilter = (filter: string, scale: number): Stage[] | undefined => {
  const text = filter.trim().toLowerCase()
  if (text === "none" || text === "") return []
  const stages: Stage[] = []
  let rest = text
  for (const [whole, name, args] of text.matchAll(/([a-z-]+)\(((?:[^()]|\([^()]*\))*)\)/g)) {
    const stage = filterStage(name!, args!.trim(), scale)
    if (!stage) return undefined
    stages.push(stage)
    rest = rest.replace(whole, "")
  }
  return rest.trim() ? undefined : stages
}
