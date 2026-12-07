/** Units you can draw in. `pt` is a typographic point, 1/72 inch. */
export type Unit = "px" | "in" | "cm" | "mm" | "pt"

const INCHES_PER_UNIT: Record<Exclude<Unit, "px">, number> = {
  in: 1,
  cm: 1 / 2.54,
  mm: 1 / 25.4,
  pt: 1 / 72,
}

const inchesPer = (unit: Unit, pixelsPerInch: number) => (unit === "px" ? 1 / pixelsPerInch : INCHES_PER_UNIT[unit])

/**
 * Converts a length between units. `pixelsPerInch` only matters when one side is `px`.
 *
 * @example
 * convert(210, "mm", "in") // ≈ 8.27
 * convert(2.54, "cm", "px", 300) // 300
 */
export function convert(value: number, from: Unit, to: Unit, pixelsPerInch = 72): number {
  if (from === to) return value
  return (value * inchesPer(from, pixelsPerInch)) / inchesPer(to, pixelsPerInch)
}
