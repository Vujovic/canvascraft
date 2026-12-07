export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value))

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const inverseLerp = (a: number, b: number, value: number) => (a === b ? 0 : (value - a) / (b - a))

export const mapRange = (
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number,
  clamped = false,
) => {
  const t = inverseLerp(inMin, inMax, value)
  return lerp(outMin, outMax, clamped ? clamp(t) : t)
}

export const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = clamp((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

export const fract = (x: number) => x - Math.floor(x)

export const pingPong = (t: number) => 1 - Math.abs(1 - 2 * fract(t))

export const damp = (current: number, target: number, lambda: number, deltaTime: number) =>
  lerp(current, target, 1 - Math.exp(-lambda * deltaTime))

export const degToRad = (degrees: number) => (degrees * Math.PI) / 180
export const radToDeg = (radians: number) => (radians * 180) / Math.PI
