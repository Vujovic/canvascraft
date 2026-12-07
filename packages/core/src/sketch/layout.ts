import { paperSizes } from "../units/paper-sizes"
import { convert, type Unit } from "../units/units"

import type { ContextType, SketchSettings } from "./types"

export interface Layout {
  units: Unit
  width: number
  height: number
  trimWidth: number
  trimHeight: number
  bleed: number
  canvasWidth: number
  canvasHeight: number
  styleWidth: number
  styleHeight: number
  pixelRatio: number
  scaleX: number
  scaleY: number
}

function resolveTrim(settings: SketchSettings<ContextType>, parentWidth: number, parentHeight: number, ppi: number) {
  const { dimensions } = settings

  if (dimensions === undefined) {
    const units = settings.units ?? "px"
    return {
      units,
      trimWidth: convert(parentWidth, "px", units, ppi),
      trimHeight: convert(parentHeight, "px", units, ppi),
    }
  }

  let units: Unit
  let w: number
  let h: number

  if (typeof dimensions === "string") {
    const paper = paperSizes[dimensions]
    units = settings.units ?? paper.units
    w = convert(paper.size[0], paper.units, units, ppi)
    h = convert(paper.size[1], paper.units, units, ppi)
  } else {
    units = settings.units ?? "px"
    ;[w, h] = dimensions
  }

  const { orientation } = settings
  if ((orientation === "landscape" && h > w) || (orientation === "portrait" && w > h)) {
    ;[w, h] = [h, w]
  }

  return { units, trimWidth: w, trimHeight: h }
}

export function computeLayout(
  settings: SketchSettings<ContextType>,
  parentWidth: number,
  parentHeight: number,
  devicePixelRatio: number,
  exporting = false,
): Layout {
  const ppi = settings.pixelsPerInch ?? 72
  const fill = settings.dimensions === undefined
  const { units, trimWidth, trimHeight } = resolveTrim(settings, parentWidth, parentHeight, ppi)

  const bleed = fill ? 0 : (settings.bleed ?? 0)
  const width = trimWidth + bleed * 2
  const height = trimHeight + bleed * 2

  const outputWidth = convert(width, units, "px", ppi)
  const outputHeight = convert(height, units, "px", ppi)

  let fit = 1
  if (!fill && settings.scaleToFit !== false) {
    const pad = settings.padding ?? 40
    fit = Math.min(
      1,
      Math.max(1, parentWidth - pad * 2) / outputWidth,
      Math.max(1, parentHeight - pad * 2) / outputHeight,
    )
  }

  const styleWidth = outputWidth * fit
  const styleHeight = outputHeight * fit

  const pixelRatio = exporting ? (settings.exportPixelRatio ?? 1) : (settings.pixelRatio ?? devicePixelRatio)
  const baseWidth = exporting ? outputWidth : styleWidth
  const baseHeight = exporting ? outputHeight : styleHeight
  const canvasWidth = Math.max(1, Math.round(baseWidth * pixelRatio))
  const canvasHeight = Math.max(1, Math.round(baseHeight * pixelRatio))

  return {
    units,
    width,
    height,
    trimWidth,
    trimHeight,
    bleed,
    canvasWidth,
    canvasHeight,
    styleWidth,
    styleHeight,
    pixelRatio,
    scaleX: canvasWidth / width,
    scaleY: canvasHeight / height,
  }
}
