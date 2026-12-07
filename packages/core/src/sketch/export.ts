/** Image formats for exports. WebP and JPEG take `encodingQuality`. */
export type ImageEncoding = "image/png" | "image/jpeg" | "image/webp"

const pad = (n: number) => String(n).padStart(2, "0")

export function timestamp(date = new Date()): string {
  const day = `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`
  const time = `${pad(date.getHours())}.${pad(date.getMinutes())}.${pad(date.getSeconds())}`
  return `${day}-${time}`
}

export function extensionFor(encoding: ImageEncoding): string {
  return { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[encoding]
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
  // Gives the browser a moment to start the download before freeing the memory.
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
