import { el } from "./dom"
import { icon } from "./icons"
import { button, colors } from "./theme"

import type { ContextType, ParamSchema, SketchManager, SketchProps } from "@canvascraft/core"

/**
 * The panel's playback row: Play/Pause, a time slider for looping sketches, and the frame counter, counted from 1.
 * Hidden for still sketches, and disabled while a frame or a recording is being saved.
 *
 * @example
 * body.append(createPlayback(manager).element)
 */
export function createPlayback<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
): { element: HTMLElement; destroy: () => void } {
  const play = el("button")
  play.type = "button"
  play.addEventListener("click", () => manager.togglePlay())

  const time = el("input", { flex: "1", minWidth: "80px" })
  time.type = "range"
  time.min = "0"
  time.setAttribute("aria-label", "Time")
  time.addEventListener("input", () => {
    const to = Number(time.value)
    manager.pause()
    manager.seek(to)
  })

  const counter = el("span", {
    minWidth: "9ch",
    textAlign: "right",
    fontVariantNumeric: "tabular-nums",
    color: colors.muted,
  })

  const element = el(
    "div",
    { display: "flex", gap: "8px", alignItems: "center", padding: "8px 12px", borderTop: `1px solid ${colors.border}` },
    play,
    time,
    counter,
  )
  element.className = "canvascraft-playback"

  let playing: boolean | undefined
  const show = (props: SketchProps<T, P>) => {
    element.style.display = props.settings.animate ? "flex" : "none"
    const loops = Number.isFinite(props.duration) && props.totalFrames > 0
    const busy = props.exporting || props.recording

    if (playing !== props.playing) {
      playing = props.playing
      play.replaceChildren(icon(playing ? "pause" : "play", 14), playing ? "Pause" : "Play")
    }
    play.disabled = busy
    Object.assign(play.style, button(busy))

    time.style.display = loops ? "" : "none"
    time.disabled = busy
    if (loops) {
      time.max = String((props.totalFrames - 1) / props.fps)
      time.step = String(1 / props.fps)
      time.value = String(props.time)
    }
    counter.textContent = `${props.frame + 1}${loops ? ` / ${props.totalFrames}` : ""}`
  }

  show(manager.props)
  return { element, destroy: manager.subscribe(show) }
}
