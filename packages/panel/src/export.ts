import { createDropdown } from "./dropdown"
import { el } from "./dom"
import { icon } from "./icons"
import { button, group, groupLabel } from "./theme"

import type { Dropdown } from "./dropdown"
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

const recordFormats: { value: RecordFormat; label: string }[] = [
  { value: "zip", label: "ZIP" },
  { value: "gif", label: "GIF" },
]

const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError"

/**
 * The panel's export groups. "Export frame" saves the current frame with a picked format and scale. "Export animation"
 * records a looping sketch as a ZIP or GIF, and its button cancels while recording. Picks start from the sketch's
 * settings and only change what the panel exports. Errors go to `onError`; a cancelled recording isn't one.
 *
 * @example
 * settings.content.append(createExport(manager, console.error).element)
 */
export function createExport<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
  onError: (error: unknown) => void,
): { element: HTMLElement; destroy: () => void } {
  const settings = () => manager.props.settings
  const picked: { encoding?: ImageEncoding; exportPixelRatio?: number; recordFormat?: RecordFormat } = {}
  const encoding = () => picked.encoding ?? settings().encoding ?? "image/png"
  const scale = () => picked.exportPixelRatio ?? settings().exportPixelRatio ?? 1
  const recordFormat = () => picked.recordFormat ?? settings().recordFormat ?? "zip"
  const scales = () => [...new Set([1, 2, 4, settings().exportPixelRatio ?? 1])].sort((a, b) => a - b)

  const exportButton = el("button", {}, icon("download", 14), "Export")
  exportButton.type = "button"
  exportButton.addEventListener("click", () => {
    manager.exportFrame({ encoding: encoding(), exportPixelRatio: scale() }).catch(onError)
  })

  const format = createDropdown(
    formats.map((f) => f.label),
    (index) => {
      picked.encoding = formats[index]?.value
      show(manager.props)
    },
  )
  format.select.setAttribute("aria-label", "Image format")

  let scaleDropdown: Dropdown | undefined
  let scaleOptions: number[] = []
  const scaleSlot = el("span", { display: "contents" })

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
    manager
      .record({
        encoding: encoding(),
        exportPixelRatio: scale(),
        recordFormat: recordFormat(),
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
    recordFormats.map((f) => f.label),
    (index) => {
      picked.recordFormat = recordFormats[index]?.value
      show(manager.props)
    },
  )
  recordDropdown.select.setAttribute("aria-label", "Record format")

  const frameGroup = el(
    "div",
    group,
    el("span", groupLabel, "Export frame"),
    el("div", { display: "flex", gap: "4px" }, exportButton, format.element, scaleSlot),
  )
  const animationGroup = el(
    "div",
    group,
    el("span", groupLabel, "Export animation"),
    el("div", { display: "flex", gap: "4px" }, recordButton, recordDropdown.element),
  )
  const element = el("div", { display: "flex", flexDirection: "column", gap: "8px" }, frameGroup, animationGroup)
  element.className = "canvascraft-export"

  const show = (props: SketchProps<T, P>) => {
    const options = scales()
    if (options.join() !== scaleOptions.join()) {
      scaleOptions = options
      scaleDropdown = createDropdown(
        options.map((s) => `${s}×`),
        (index) => {
          picked.exportPixelRatio = scaleOptions[index]
          show(manager.props)
        },
      )
      scaleDropdown.select.setAttribute("aria-label", "Scale")
      scaleSlot.replaceChildren(scaleDropdown.element)
    }
    format.show(formats.findIndex((f) => f.value === encoding()))
    scaleDropdown?.show(scaleOptions.indexOf(scale()))
    recordDropdown.show(recordFormats.findIndex((f) => f.value === recordFormat()))

    const busy = props.exporting || props.recording
    exportButton.disabled = busy
    Object.assign(exportButton.style, button(busy), { flex: "1" })

    const blocked = props.exporting && !recording
    recordButton.disabled = blocked
    Object.assign(recordButton.style, button(blocked), { flex: "1" })
    recordLabel.textContent = recording ? `Cancel · ${Math.round(progress * 100)}%` : "Record"

    const loops = Number.isFinite(props.duration) && props.totalFrames > 0
    animationGroup.style.display = loops ? "" : "none"
  }

  show(manager.props)
  return { element, destroy: manager.subscribe(show) }
}
