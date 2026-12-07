import type { Unit } from "./units"

interface Paper {
  size: readonly [width: number, height: number]
  units: Unit
}

/**
 * Paper sizes for `dimensions`, portrait, in their usual units.
 *
 * @example
 * paperSizes.A4 // { size: [210, 297], units: "mm" }
 */
export const paperSizes = {
  A3: { size: [297, 420], units: "mm" },
  A4: { size: [210, 297], units: "mm" },
  A5: { size: [148, 210], units: "mm" },
  A6: { size: [105, 148], units: "mm" },
  letter: { size: [8.5, 11], units: "in" },
  tabloid: { size: [11, 17], units: "in" },
  postcard: { size: [4, 6], units: "in" },
  poster: { size: [18, 24], units: "in" },
} as const satisfies Record<string, Paper>

/** A paper size name, like `"A4"` or `"letter"`. */
export type PaperSize = keyof typeof paperSizes
