import { afterEach, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"

import { createSketch } from "@canvascraft/core"

import { createPanel } from "./create-panel"

import type { Panel } from "./create-panel"

const RATE = 8000

const mount = () => {
  const parent = document.createElement("div")
  parent.style.cssText = "width: 600px; height: 400px"
  const canvas = document.createElement("canvas")
  parent.append(canvas)
  document.body.append(parent)
  return canvas
}

const wav = (seconds = 1) => {
  const samples = Array.from({ length: RATE * seconds }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / RATE))
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2))
  const text = (offset: number, value: string) =>
    [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)))
  text(0, "RIFF")
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, "WAVEfmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, "data")
  view.setUint32(40, samples.length * 2, true)
  samples.forEach((sample, i) => view.setInt16(44 + i * 2, sample * 0x7fff, true))
  return new Blob([view.buffer], { type: "audio/wav" })
}

const sound = (panel: Panel) => {
  const playback = panel.element.querySelector<HTMLElement>(".canvascraft-playback")!
  const popup = panel.element.querySelector<HTMLElement>(".canvascraft-volume")!
  return {
    playback,
    speaker: [...playback.querySelectorAll("button")].at(-1)!,
    popup,
    volume: popup.querySelector<HTMLInputElement>("input[type=range]")!,
    mute: popup.querySelector("button")!,
  }
}

afterEach(() => {
  document.body.replaceChildren()
  sessionStorage.clear()
  localStorage.clear()
  vi.restoreAllMocks()
})

it("has no speaker without audio, and counts frames", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, duration: 2, fps: 10, playing: false })
  const { playback, speaker } = sound(createPanel(manager, { collapsed: false }))
  expect(speaker.style.display).toBe("none")
  expect(playback.textContent).toBe("1 / 20")
  manager.destroy()
})

it("shows the time as minutes and seconds with audio", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav(75) })
  const { playback } = sound(createPanel(manager, { collapsed: false }))
  expect(playback.textContent).toBe("0:00 / 1:15")
  manager.seek(62.5)
  expect(playback.textContent).toBe("1:02 / 1:15")
  manager.destroy()
})

it("opens a volume pop-up that mutes and sets the volume", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav() })
  const { speaker, popup, volume, mute } = sound(createPanel(manager, { collapsed: false }))
  expect(speaker.style.display).toBe("flex")
  expect(popup.style.display).toBe("none")

  speaker.click()
  expect(popup.style.display).toBe("flex")
  expect(speaker.getAttribute("aria-expanded")).toBe("true")
  expect(volume.value).toBe("1")

  mute.click()
  expect(manager.audio.muted).toBe(true)
  expect(mute.getAttribute("aria-pressed")).toBe("true")
  expect(volume.value).toBe("0")

  volume.value = "0.4"
  volume.dispatchEvent(new Event("input"))
  expect([manager.audio.volume, manager.audio.muted]).toEqual([0.4, false])

  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))
  expect(popup.style.display).toBe("none")
  manager.destroy()
})

it("disables the speaker for a track that can't load", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: "/missing.mp3" })
  const { speaker } = sound(createPanel(manager, { collapsed: false }))
  expect(speaker.disabled).toBe(true)
  expect(speaker.title).toBe("The audio couldn't load")
  manager.destroy()
})

it("turns the sound on from the speaker while the browser blocks it", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: wav() })
  const { speaker, popup } = sound(createPanel(manager, { collapsed: false }))
  await vi.waitFor(() => expect(speaker.title).toBe("Turn sound on"))

  await userEvent.click(speaker)
  await vi.waitFor(() => expect(manager.props.audio.state).toBe("ready"))
  expect(popup.style.display).toBe("none")
  expect(speaker.title).toBe("Volume")
  manager.destroy()
})

it("has no speaker for the microphone", async () => {
  const context = new AudioContext()
  const stream = context.createMediaStreamDestination().stream
  vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(stream)
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: "microphone" })
  const { speaker } = sound(createPanel(manager, { collapsed: false }))
  expect(speaker.style.display).toBe("none")
  manager.destroy()
  await context.close()
})
