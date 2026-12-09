/**
 * Image formats for exports. WebP and JPEG take `encodingQuality`. `"image/svg+xml"` saves vector SVG, for 2D sketches
 * only: pen plotters and design tools read it at the sketch's real size.
 *
 * @example
 * defineSketch({ dimensions: "A4", units: "mm", encoding: "image/svg+xml" }, () => ({ context }) => {
 *   context.strokeRect(10, 10, 190, 277) // saved as a 210 × 297 mm SVG
 * })
 */
export type ImageEncoding = "image/png" | "image/jpeg" | "image/webp" | "image/svg+xml"

const pad = (n: number) => String(n).padStart(2, "0")

export function timestamp(date = new Date()): string {
  const day = `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
  const time = `${pad(date.getHours())}.${pad(date.getMinutes())}.${pad(date.getSeconds())}`
  return `${day}-${time}`
}

export function extensionFor(encoding: ImageEncoding): string {
  return { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" }[encoding]
}

export function canvasToBlob(canvas: HTMLCanvasElement, encoding: ImageEncoding, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("[canvascraft] toBlob failed (canvas too large?)"))),
      encoding,
      quality,
    )
  })
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
