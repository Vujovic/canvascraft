export type Unit = "px" | "in" | "cm" | "mm" | "pt"

const INCHES_PER_UNIT: Record<Exclude<Unit, "px">, number> = {
  in: 1,
  cm: 1 / 2.54,
  mm: 1 / 25.4,
  pt: 1 / 72,
}

const inchesPer = (unit: Unit, pixelsPerInch: number) => (unit === "px" ? 1 / pixelsPerInch : INCHES_PER_UNIT[unit])

export function convert(value: number, from: Unit, to: Unit, pixelsPerInch = 72): number {
  if (from === to) return value
  return (value * inchesPer(from, pixelsPerInch)) / inchesPer(to, pixelsPerInch)
}
