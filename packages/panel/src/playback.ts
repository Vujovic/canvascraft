import { el } from "./dom"
import { icon } from "./icons"
import { createSound } from "./sound"
import { button, colors } from "./theme"

import type { ContextType, ParamSchema, SketchManager, SketchProps } from "@canvascraft/core"

const clock = (seconds: number) => {
  const whole = Math.floor(seconds)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}

/**
 * The panel's playback row: a Play/Pause icon button, a time slider for looping sketches, the frame counter,
 * counted from 1, and a repeat toggle for `settings.loop`. Sketches with audio show the time as minutes and seconds instead, and get a speaker button whose
 * volume pop-up goes in `popup`. Dragging the slider holds the sketch, and its audio, still, then plays on from the new
 * time if it was playing. Hidden for still sketches, and disabled while a frame or a recording is being saved.
 *
 * @example
 * const playback = createPlayback(manager)
 * body.append(playback.element)
 * panel.append(playback.popup)
 */
export function createPlayback<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
): { element: HTMLElement; popup: HTMLElement; destroy: () => void } {
  const play = el("button")
  play.type = "button"
  play.addEventListener("click", () => manager.togglePlay())

  const time = el("input", { flex: "1", minWidth: "80px" })
  time.type = "range"
  time.min = "0"
  time.setAttribute("aria-label", "Time")
  let resume = false
  time.addEventListener("input", () => {
    const to = Number(time.value)
    if (manager.props.playing) {
      resume = true
      manager.pause()
    }
    manager.seek(to)
  })
  time.addEventListener("change", () => {
    if (resume) manager.play()
    resume = false
  })

  const counter = el("span", {
    minWidth: "9ch",
    textAlign: "right",
    fontVariantNumeric: "tabular-nums",
    color: colors.muted,
  })

  const repeat = el("button", {
    display: "flex",
    padding: "4px",
    border: "none",
    borderRadius: "6px",
    background: "none",
    cursor: "pointer",
  })
  repeat.type = "button"
  repeat.append(icon("repeat"))
  repeat.setAttribute("aria-label", "Repeat")
  repeat.title = "Repeat"
  repeat.addEventListener("click", () => manager.update({ loop: manager.props.settings.loop === false }))

  const element = el(
    "div",
    { display: "flex", gap: "8px", alignItems: "center", padding: "8px 12px", borderTop: `1px solid ${colors.border}` },
    play,
    time,
    counter,
    repeat,
  )
  const sound = createSound(manager)
  element.append(sound.button)
  element.className = "canvascraft-playback"

  let playing: boolean | undefined
  const show = (props: SketchProps<T, P>) => {
    element.style.display = props.settings.animate ? "flex" : "none"
    const loops = Number.isFinite(props.duration) && props.totalFrames > 0
    const busy = props.exporting || props.recording

    if (playing !== props.playing) {
      playing = props.playing
      play.replaceChildren(icon(playing ? "pause" : "play", 14))
      play.setAttribute("aria-label", playing ? "Pause" : "Play")
      play.title = playing ? "Pause" : "Play"
    }
    play.disabled = busy
    Object.assign(play.style, button(busy), { padding: "5px 8px" })

    const repeating = props.settings.loop !== false
    repeat.style.display = loops ? "flex" : "none"
    repeat.disabled = busy
    repeat.setAttribute("aria-pressed", String(repeating))
    repeat.style.color = repeating ? colors.accent : colors.muted
    repeat.style.opacity = busy ? "0.4" : "1"

    time.style.display = loops ? "" : "none"
    time.disabled = busy
    if (loops) {
      time.max = String((props.totalFrames - 1) / props.fps)
      time.step = String(1 / props.fps)
      time.value = String(props.time)
    }
    counter.textContent =
      props.settings.audio === undefined
        ? `${props.frame + 1}${loops ? ` / ${props.totalFrames}` : ""}`
        : `${clock(props.time)}${loops ? ` / ${clock(props.duration)}` : ""}`
  }

  show(manager.props)
  const unsubscribe = manager.subscribe(show)
  return {
    element,
    popup: sound.popup,
    destroy: () => {
      unsubscribe()
      sound.destroy()
    },
  }
}
