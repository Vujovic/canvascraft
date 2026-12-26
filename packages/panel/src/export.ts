import { createDropdown } from "./dropdown"
import { el } from "./dom"
import { icon } from "./icons"
import { button, group, groupLabel } from "./theme"

import type {
  ContextType,
  ImageEncoding,
  ParamSchema,
  RecordFormat,
  SketchManager,
  SketchProps,
} from "@canvascraft/core"

const formats: { value: ImageEncoding; label: string }[] = [
  { value: "image/png", label: "PNG" },
  { value: "image/jpeg", label: "JPEG" },
  { value: "image/webp", label: "WebP" },
  { value: "image/svg+xml", label: "SVG" },
]

const recordings: { recordFormat: RecordFormat; encoding?: ImageEncoding; label: string }[] = [
  { recordFormat: "mp4", label: "MP4" },
  { recordFormat: "gif", label: "GIF" },
  ...formats.map(({ value, label }) => ({ recordFormat: "zip" as const, encoding: value, label: `ZIP of ${label}s` })),
]

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError"

/**
 * A dropdown of export scales: 1×, 2×, 4× and the sketch's own. Starts on the sketch's own scale until one is picked.
 *
 * @example
 * const scale = createScale("Scale")
 * scale.show(3)
 * scale.value() // 3
 */
function createScale(label: string): { element: HTMLElement; value: () => number; show: (own: number) => void } {
  const element = el("span", { display: "contents" })
  let options: number[] = []
  let own = 1
  let picked: number | undefined
  let dropdown = createDropdown([], () => {})
  const value = () => picked ?? own

  const show = (next: number) => {
    own = next
    const scales = [...new Set([1, 2, 4, own, value()])].sort((a, b) => a - b)
    if (scales.join() !== options.join()) {
      options = scales
      dropdown = createDropdown(
        scales.map((s) => `${s}×`),
        (index) => (picked = scales[index]),
      )
      dropdown.select.setAttribute("aria-label", label)
      element.replaceChildren(dropdown.element)
    }
    dropdown.show(options.indexOf(value()))
  }

  return { element, value, show }
}

/**
 * The panel's export groups. "Export frame" saves the current frame, "Export animation" records a looping sketch as an
 * MP4, a GIF or a ZIP of images. While it records, its pickers make room for a wide cancel button. Each group has its
 * own format and scale. Picks start from the sketch's settings and only change what the panel exports. `onStart`
 * runs when an export begins. Errors go to `onError`; a cancelled recording isn't one.
 *
 * @example
 * settings.content.append(createExport(manager, { onStart: () => {}, onError: console.error }).element)
 */
export function createExport<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
  { onStart, onError }: { onStart: () => void; onError: (error: unknown) => void },
): { element: HTMLElement; destroy: () => void } {
  let own = manager.props.settings
  let saving = false
  let pickedFormat: ImageEncoding | undefined
  let pickedRecording: (typeof recordings)[number] | undefined
  const ownEncoding = () => own.encoding ?? "image/png"
  const encoding = () => pickedFormat ?? ownEncoding()
  const ownRecording = () => {
    const wanted = own.recordFormat ?? "mp4"
    return recordings.find((r) => r.recordFormat === wanted && (wanted !== "zip" || r.encoding === ownEncoding()))
  }
  const recordingPick = () => pickedRecording ?? ownRecording()

  const exportButton = el("button", {}, icon("download", 14), "Export")
  exportButton.type = "button"
  exportButton.addEventListener("click", () => {
    saving = true
    onStart()
    manager
      .exportFrame({ encoding: encoding(), exportPixelRatio: scale.value() })
      .catch(onError)
      .finally(() => {
        saving = false
        show(manager.props)
      })
  })

  const format = createDropdown(
    formats.map((f) => f.label),
    (index) => (pickedFormat = formats[index]?.value),
  )
  format.select.setAttribute("aria-label", "Image format")

  const scale = createScale("Scale")

  let recording: AbortController | undefined
  let progress = 0
  const recordLabel = el("span")
  const recordButton = el("button", {}, icon("record", 14), recordLabel)
  recordButton.type = "button"
  recordButton.addEventListener("click", () => {
    if (recording) return recording.abort()
    const controller = new AbortController()
    recording = controller
    progress = 0
    onStart()
    manager
      .record({
        encoding: pickedRecording?.encoding,
        exportPixelRatio: recordScale.value(),
        recordFormat: pickedRecording?.recordFormat,
        signal: controller.signal,
        onProgress: (p) => {
          progress = p
          show(manager.props)
        },
      })
      .catch((error: unknown) => isAbort(error) || onError(error))
      .finally(() => {
        recording = undefined
        show(manager.props)
      })
    show(manager.props)
  })

  const recordDropdown = createDropdown(
    recordings.map((r) => r.label),
    (index) => (pickedRecording = recordings[index]),
  )
  recordDropdown.select.setAttribute("aria-label", "Record format")
  const recordScale = createScale("Record scale")
  const recordPickers = el("span", { display: "contents" }, recordDropdown.element, recordScale.element)

  const frameGroup = el(
    "div",
    group,
    el("span", groupLabel, "Export frame"),
    el("div", { display: "flex", gap: "4px" }, exportButton, format.element, scale.element),
  )
  const animationGroup = el(
    "div",
    group,
    el("span", groupLabel, "Export animation"),
    el("div", { display: "flex", gap: "4px" }, recordButton, recordPickers),
  )
  const element = el("div", { display: "flex", flexDirection: "column", gap: "8px" }, frameGroup, animationGroup)
  element.className = "canvascraft-export"

  const show = (props: SketchProps<T, P>) => {
    const busy = props.exporting || props.recording
    if (!busy && !saving && !recording) own = props.settings
    format.show(formats.findIndex((f) => f.value === encoding()))
    scale.show(own.exportPixelRatio ?? 1)
    recordDropdown.show(recordings.findIndex((r) => r === recordingPick()))
    recordScale.show(own.exportPixelRatio ?? 1)

    exportButton.disabled = busy
    Object.assign(exportButton.style, button(busy), { flex: "1" })

    const blocked = props.exporting && !recording
    recordButton.disabled = blocked
    Object.assign(recordButton.style, button(blocked), { flex: "1" })
    recordPickers.style.display = recording ? "none" : "contents"
    recordLabel.textContent = recording ? `Cancel · ${Math.round(progress * 100)}%` : "Record"

    const loops = Number.isFinite(props.duration) && props.totalFrames > 0
    animationGroup.style.display = loops ? "" : "none"
  }

  show(manager.props)
  return { element, destroy: manager.subscribe(show) }
}
