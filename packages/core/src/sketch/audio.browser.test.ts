import { afterEach, expect, it, vi } from "vitest"
import { userEvent } from "vitest/browser"

import { createSketch } from "./create-sketch"

const RATE = 44100

const mount = () => {
  const parent = document.createElement("div")
  parent.style.cssText = "width: 400px; height: 300px"
  const canvas = document.createElement("canvas")
  parent.append(canvas)
  document.body.append(parent)
  return canvas
}

const wav = (...tones: number[]) => tone(1, ...tones)

const tone = (seconds: number, ...tones: number[]) => {
  const samples = tones.flatMap((frequency) =>
    Array.from({ length: Math.round(RATE * seconds) }, (_, i) => 0.5 * Math.sin((2 * Math.PI * frequency * i) / RATE)),
  )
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

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
})

const spyOnPlayback = () => ({
  start: vi.spyOn(AudioBufferSourceNode.prototype, "start"),
  stop: vi.spyOn(AudioBufferSourceNode.prototype, "stop"),
})

it("is silent and empty without audio", async () => {
  const manager = await createSketch(mount(), () => () => {})
  expect(manager.props.audio).toMatchObject({ state: "none", duration: 0, level: 0, bass: 0, treble: 0 })
  manager.destroy()
})

it("decodes the track and follows the time", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav(100, 6000) })
  expect(manager.props.audio).toMatchObject({ state: "ready", duration: 2 })

  manager.seek(0.5)
  const low = { ...manager.props.audio }
  expect(low.level).toBeGreaterThan(0.4)
  expect(low.bass).toBeGreaterThan(low.treble)

  manager.seek(1.5)
  const high = { ...manager.props.audio }
  expect(high.treble).toBeGreaterThan(high.bass)
  manager.destroy()
})

it("gives the same values every time for the same time", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav(440) })
  manager.seek(0.3)
  const first = manager.props.audio.mid
  manager.seek(0.7)
  manager.seek(0.3)
  expect(manager.props.audio.mid).toBe(first)
  manager.destroy()
})

it("uses the track length as the duration unless one is set", async () => {
  const audio = wav(440, 440, 440)
  const fromTrack = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio })
  expect(fromTrack.props.duration).toBe(3)
  fromTrack.destroy()

  const own = await createSketch(mount(), () => () => {}, { animate: true, playing: false, duration: 1, audio })
  expect(own.props.duration).toBe(1)
  own.destroy()
})

it("reports a track that can't load and keeps running", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  let renders = 0
  const manager = await createSketch(mount(), () => () => void renders++, { audio: "/missing.mp3" })
  expect(manager.props.audio.state).toBe("error")
  expect(renders).toBeGreaterThan(0)
  manager.destroy()
})

it("loads new audio from update() and clears it again", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false })
  manager.update({ audio: wav(440) })
  await vi.waitFor(() => expect(manager.props.audio.state).toBe("ready"))
  expect(manager.props.duration).toBe(1)

  manager.update({ audio: undefined })
  await vi.waitFor(() => expect(manager.props.audio.state).toBe("none"))
  expect(manager.props.duration).toBe(Infinity)
  manager.destroy()
})

it("starts the track at the sketch's time on play and stops it on pause", async () => {
  const playback = spyOnPlayback()
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav(440, 440) })
  manager.seek(0.5)
  manager.play()
  expect(playback.start).toHaveBeenCalledTimes(1)
  const [when, offset] = playback.start.mock.calls[0]!
  expect(when).toBe(0)
  expect(offset).toBeGreaterThanOrEqual(0.5)
  expect(offset).toBeLessThan(0.75)

  manager.pause()
  expect(playback.stop).toHaveBeenCalledTimes(1)
  manager.destroy()
})

it("restarts the track from the new time when seeking while playing", async () => {
  const playback = spyOnPlayback()
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav(440, 440) })
  manager.play()
  manager.seek(1.5)
  expect(playback.start).toHaveBeenCalledTimes(2)
  expect(playback.start.mock.calls[1]![1]).toBeGreaterThanOrEqual(1.5)

  manager.pause()
  manager.seek(0.2)
  expect(playback.start).toHaveBeenCalledTimes(2)
  manager.destroy()
})

it("starts the track again when the loop wraps", async () => {
  const playback = spyOnPlayback()
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: tone(0.15, 440) })
  await vi.waitFor(() => expect(playback.start.mock.calls.length).toBeGreaterThanOrEqual(2), { timeout: 2000 })
  manager.destroy()
})

it("stops the sound when the sketch is destroyed", async () => {
  const playback = spyOnPlayback()
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: wav(440) })
  expect(playback.start).toHaveBeenCalledTimes(1)
  manager.destroy()
  expect(playback.stop).toHaveBeenCalled()
})

it("keeps volume and mute, and tells subscribers", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false, audio: wav(440) })
  const changes = vi.fn()
  manager.subscribe(changes)
  changes.mockClear()

  manager.audio.volume = 0.5
  manager.audio.muted = true
  expect([manager.audio.volume, manager.audio.muted]).toEqual([0.5, true])
  expect(changes).toHaveBeenCalledTimes(2)

  manager.audio.volume = -1
  expect(manager.audio.volume).toBe(0)
  manager.destroy()
})

it("switches source with setSource and resolves once it's ready", async () => {
  const manager = await createSketch(mount(), () => () => {}, { animate: true, playing: false })
  await manager.audio.setSource(wav(440, 440))
  expect(manager.props.audio.state).toBe("ready")
  expect(manager.props.duration).toBe(2)

  await manager.audio.setSource(undefined)
  expect(manager.props.audio.state).toBe("none")
  manager.destroy()
})

it("waits for a click when the browser blocks sound, then plays from the sketch's time", async () => {
  const canvas = mount()
  const changes = vi.fn()
  const manager = await createSketch(canvas, () => () => {}, { animate: true, audio: wav(440, 440) })
  manager.subscribe(changes)
  await vi.waitFor(() => expect(manager.props.audio.state).toBe("blocked"))
  await vi.waitFor(() => expect(manager.props.time).toBeGreaterThan(0.1))

  const playback = spyOnPlayback()
  await userEvent.click(canvas)
  await vi.waitFor(() => expect(manager.props.audio.state).toBe("ready"))
  expect(playback.start.mock.calls.at(-1)![1]).toBeGreaterThan(0.1)
  expect(changes).toHaveBeenCalledWith(expect.objectContaining({ playing: true }))
  manager.destroy()
})

const fakeMicrophone = async (frequency: number) => {
  await userEvent.click(document.body)
  const context = new AudioContext()
  const oscillator = context.createOscillator()
  oscillator.frequency.value = frequency
  const destination = context.createMediaStreamDestination()
  oscillator.connect(destination)
  oscillator.start()
  const getUserMedia = vi.spyOn(navigator.mediaDevices, "getUserMedia").mockResolvedValue(destination.stream)
  return { stream: destination.stream, getUserMedia, close: () => context.close() }
}

it("measures live microphone input", async () => {
  const microphone = await fakeMicrophone(100)
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: "microphone" })
  expect(microphone.getUserMedia).toHaveBeenCalledWith({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  })
  expect(manager.props.audio).toMatchObject({ state: "ready", duration: 0 })
  expect(manager.props.duration).toBe(Infinity)
  await vi.waitFor(() => {
    const { level, bass, treble } = manager.props.audio
    expect(level).toBeGreaterThan(0.2)
    expect(bass).toBeGreaterThan(treble)
  })
  manager.destroy()
  await microphone.close()
})

it("records the sound into an MP4, cut to the animation's length", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {})
  const audio = wav(200, 2000)
  const settings = { animate: true, playing: false, fps: 10, duration: 1.5, recordFormat: "mp4", audio } as const
  const manager = await createSketch(mount(), () => () => {}, settings)
  manager.audio.muted = true
  const file = await manager.record({ download: false })

  const sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer())
  expect(sound.duration).toBeCloseTo(1.5, 1)
  const samples = sound.getChannelData(0)
  const crossings = (from: number, to: number) => {
    const part = samples.slice(from * RATE, to * RATE)
    return part.filter((sample, i) => i > 0 && sample > 0 !== part[i - 1]! > 0).length / 2 / (to - from)
  }
  expect(crossings(0.2, 0.9) / 200).toBeCloseTo(1, 1)
  expect(crossings(1.1, 1.4) / 2000).toBeCloseTo(1, 1)
  manager.destroy()
})

it("refuses to record with the microphone and frees it on destroy", async () => {
  const microphone = await fakeMicrophone(440)
  const [track] = microphone.stream.getTracks()
  const stop = vi.spyOn(track!, "stop")
  const manager = await createSketch(mount(), () => () => {}, { animate: true, duration: 1, audio: "microphone" })
  await expect(manager.record({ download: false })).rejects.toThrow("microphone")
  manager.destroy()
  expect(stop).toHaveBeenCalled()
  await microphone.close()
})

it("reports a denied microphone", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.spyOn(navigator.mediaDevices, "getUserMedia").mockRejectedValue(new DOMException("denied", "NotAllowedError"))
  const manager = await createSketch(mount(), () => () => {}, { audio: "microphone" })
  expect(manager.props.audio.state).toBe("error")
  expect(console.error).toHaveBeenCalledWith(
    expect.objectContaining({ message: expect.stringContaining("microphone") }),
  )
  manager.destroy()
})

it("fades the volume to 0 when muted, while playing", async () => {
  await userEvent.click(document.body)
  const ramp = vi.spyOn(AudioParam.prototype, "setTargetAtTime")
  const manager = await createSketch(mount(), () => () => {}, { animate: true, audio: wav(440) })
  manager.audio.volume = 0.25
  expect(ramp.mock.calls.at(-1)![0]).toBe(0.25)
  manager.audio.muted = true
  expect(ramp.mock.calls.at(-1)![0]).toBe(0)
  manager.destroy()
})
