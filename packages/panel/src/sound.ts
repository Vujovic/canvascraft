import { el } from "./dom"
import { icon } from "./icons"
import { colors } from "./theme"

import type { ContextType, ParamSchema, SketchManager, SketchProps } from "@canvascraft/core"

const titles = {
  ready: "Volume",
  loading: "Loading audio…",
  error: "The audio couldn't load",
  blocked: "Turn sound on",
}

const iconButton = {
  display: "flex",
  padding: "4px",
  border: "none",
  borderRadius: "6px",
  background: "none",
  cursor: "pointer",
}

/**
 * The panel's speaker button, for the playback row of sketches with `settings.audio`, and the small volume pop-up it
 * opens: a vertical slider with a mute button under it. While the browser keeps the sound off, the button turns the
 * sound on instead. Hidden without audio, and for the microphone, which isn't played back. The pop-up closes on a
 * second click, Escape or a click anywhere else.
 *
 * @example
 * const sound = createSound(manager)
 * row.append(sound.button)
 * panel.append(sound.popup)
 */
export function createSound<T extends ContextType, P extends ParamSchema>(
  manager: SketchManager<T, P>,
): { button: HTMLButtonElement; popup: HTMLElement; destroy: () => void } {
  const button = el("button", { ...iconButton, color: "inherit" })
  button.type = "button"
  button.setAttribute("aria-expanded", "false")

  const volume = el("input", {
    writingMode: "vertical-lr",
    direction: "rtl",
    width: "16px",
    height: "96px",
    margin: "0",
  })
  volume.type = "range"
  volume.min = "0"
  volume.max = "1"
  volume.step = "0.01"
  volume.setAttribute("aria-label", "Volume")
  volume.setAttribute("aria-orientation", "vertical")
  volume.addEventListener("input", () => {
    manager.audio.volume = Number(volume.value)
    manager.audio.muted = false
  })

  const mute = el("button", { ...iconButton, color: colors.muted })
  mute.type = "button"
  mute.addEventListener("click", () => (manager.audio.muted = !manager.audio.muted))

  const popup = el(
    "div",
    {
      position: "absolute",
      zIndex: "1",
      display: "none",
      flexDirection: "column",
      alignItems: "center",
      gap: "8px",
      padding: "10px 6px 6px",
      borderRadius: "8px",
      background: colors.background,
      border: `1px solid ${colors.border}`,
      boxShadow: "0 8px 24px rgb(0 0 0 / 0.18)",
      backdropFilter: "blur(8px)",
    },
    volume,
    mute,
  )
  popup.className = "canvascraft-volume"
  popup.setAttribute("role", "dialog")
  popup.setAttribute("aria-label", "Volume")

  const isOpen = () => popup.style.display !== "none"
  const setOpen = (open: boolean) => {
    const panel = popup.parentElement?.getBoundingClientRect()
    if (open && panel) {
      const box = button.getBoundingClientRect()
      popup.style.top = `${box.bottom - panel.top + 6}px`
      popup.style.right = `${panel.right - box.right}px`
    }
    popup.style.display = open ? "flex" : "none"
    button.setAttribute("aria-expanded", String(open))
  }

  button.addEventListener("click", () => {
    if (manager.props.audio.state === "ready") setOpen(!isOpen())
  })
  const onPointerDown = (event: PointerEvent) => {
    const target = event.target as Node
    if (isOpen() && !popup.contains(target) && !button.contains(target)) setOpen(false)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && isOpen()) setOpen(false)
  }
  document.addEventListener("pointerdown", onPointerDown)
  document.addEventListener("keydown", onKeyDown)

  let shown = ""
  const show = ({ audio, settings }: SketchProps<T, P>) => {
    const { muted, volume: level } = manager.audio
    const live = settings.audio === "microphone"
    const key = `${audio.state}|${String(live)}|${String(muted)}|${level}`
    if (key === shown) return
    shown = key

    const { state } = audio
    const visible = state !== "none" && !live
    button.style.display = visible ? "flex" : "none"
    if (state !== "ready") setOpen(false)

    const title = state === "none" ? "" : titles[state]
    const silent = muted || level === 0 || state === "blocked"
    button.replaceChildren(icon(silent ? "volumeOff" : "volume"))
    button.title = title
    button.setAttribute("aria-label", title)
    button.disabled = state === "loading" || state === "error"
    button.style.opacity = button.disabled ? "0.4" : "1"
    button.style.cursor = button.disabled ? "default" : "pointer"
    button.style.color = state === "blocked" ? colors.accent : "inherit"

    mute.replaceChildren(icon(muted ? "volumeOff" : "volume", 14))
    mute.setAttribute("aria-label", muted ? "Unmute" : "Mute")
    mute.setAttribute("aria-pressed", String(muted))
    mute.title = muted ? "Unmute" : "Mute"
    volume.value = String(muted ? 0 : level)
  }

  show(manager.props)
  const unsubscribe = manager.subscribe(show)

  return {
    button,
    popup,
    destroy: () => {
      unsubscribe()
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
      popup.remove()
    },
  }
}
