import { analyseSamples } from "../utils/fft"

import type { ParamSchema } from "../params/params"
import type { LoopClock } from "./loop"
import type { SketchState } from "./state"
import type { AudioSource, ContextType, SketchAudio } from "./types"

const SAMPLE_RATE = 44100
const WINDOW = 2048
const HOP = 1024
const WEIGHTS = [1, 0.5, 0.25, 0.125]
const WEIGHT_SUM = WEIGHTS.reduce((sum, weight) => sum + weight, 0)
const GESTURES = ["pointerdown", "pointerup", "keydown"] as const
const LIVE_INTERVAL = 1000 / 120
const LIVE_SMOOTHING = 0.5
const VOLUME_RAMP = 0.015

/** Loads and plays the sketch's audio, and keeps `props.audio` in step with `props.time`. */
export interface Audio extends LoopClock {
  /**
   * Loads and decodes `source`, opens the microphone for `"microphone"`, or clears the audio without one. Never
   * rejects: failures go to `onError`.
   */
  load: (source: AudioSource | undefined) => Promise<void>
  /** Stops the sound, drops the track, closes the audio output and ignores any load still running. */
  destroy: () => void
  /** Playback volume, `0` or more. Fades over a few milliseconds, so it doesn't click. */
  volume: number
  /** Silences playback without changing `volume`. */
  muted: boolean
}

/** Callbacks the audio module uses. */
export interface AudioCallbacks {
  /** Gets a load failure, like a missing file or a format the browser can't decode. */
  onError: (error: unknown) => void
  /** Runs when `props.audio.state` changes after a load, like the sound being blocked or let through, and when the volume or mute changes. */
  onChange: () => void
}

const decode = async (source: AudioSource) => {
  const data = typeof source === "string" ? await fetchAudio(source) : await source.arrayBuffer()
  const buffer = await new OfflineAudioContext(1, 1, SAMPLE_RATE).decodeAudioData(data)
  const mono = new Float32Array(buffer.length)
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < mono.length; i++) mono[i] = mono[i]! + samples[i]! / buffer.numberOfChannels
  }
  return { buffer, mono }
}

const openMicrophone = async () => {
  if (!("mediaDevices" in navigator)) {
    throw new Error("[canvascraft] This page can't use the microphone: it needs HTTPS or localhost")
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
  } catch (cause) {
    throw new Error("[canvascraft] Could not use the microphone: access was denied, or there is none", { cause })
  }
}

const fetchAudio = async (url: string) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`[canvascraft] Could not load audio from "${url}" (${response.status})`)
  return response.arrayBuffer()
}

/**
 * Creates the `Audio` module. Internal: `props.audio` becomes a getter that analyses the decoded track at
 * `props.time` when it's read, so the values are the same on every run, while paused, after a seek and in `record()`.
 * Each read blends the latest window with three earlier ones, for light smoothing.
 *
 * As the loop's clock, it plays the track from the sketch's time and then leads that time, so picture and sound
 * stay together. The track starts ahead by the output latency, so what you hear matches what you see.
 *
 * The microphone is live, so it never leads the time and isn't played back. Its values come from the latest
 * samples, read at most 120 times a second and blended with the previous reading.
 *
 * Browsers keep sound off until the person clicks or presses a key. Playing before that sets the state to
 * `"blocked"` and the time counts frames; the next click or key press anywhere turns the sound on, in step with the
 * sketch's time.
 */
export function createAudio<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { onError, onChange }: AudioCallbacks,
): Audio {
  const { props } = state
  const spectrum = new Float32Array(WINDOW / 2)
  const waveform = new Float32Array(WINDOW)
  const audio: SketchAudio = { state: "none", duration: 0, level: 0, bass: 0, mid: 0, treble: 0, spectrum, waveform }

  let track: Float32Array | undefined
  let buffer: AudioBuffer | undefined
  let analysedAt = -1
  let liveAt = -Infinity
  let loads = 0
  let microphone: { stream: MediaStream; input: MediaStreamAudioSourceNode; analyser: AnalyserNode } | undefined

  let output: AudioContext | undefined
  let gain: GainNode | undefined
  let volume = 1
  let muted = false
  let player: AudioBufferSourceNode | undefined
  let startedAt = 0
  let playing = false

  const stopPlayer = () => {
    player?.stop()
    player?.disconnect()
    player = undefined
  }

  const unlock = () => {
    output?.resume().catch(() => {})
  }

  const listen = (on: boolean) => {
    for (const name of GESTURES) {
      if (on) window.addEventListener(name, unlock, true)
      else window.removeEventListener(name, unlock, true)
    }
  }

  const block = () => {
    if (audio.state !== "ready") return
    audio.state = "blocked"
    listen(true)
    onChange()
  }

  const onStateChange = () => {
    if (output?.state !== "running" || audio.state !== "blocked") return
    audio.state = "ready"
    listen(false)
    if (playing) start(props.time)
    onChange()
  }

  const applyVolume = () => {
    if (!output || !gain) return
    gain.gain.setTargetAtTime(muted ? 0 : volume, output.currentTime, VOLUME_RAMP)
  }

  const openOutput = () => {
    if (!output) {
      output = new AudioContext()
      output.addEventListener("statechange", onStateChange)
      gain = output.createGain()
      gain.gain.value = muted ? 0 : volume
      gain.connect(output.destination)
    }
    unlock()
    if (output.state !== "running") block()
    return output
  }

  const start = (time: number) => {
    stopPlayer()
    playing = true
    if (!buffer) return
    output = openOutput()
    startedAt = output.currentTime - time
    const offset = time + (output.outputLatency || 0) + (output.baseLatency || 0)
    if (offset >= buffer.duration) return
    player = output.createBufferSource()
    player.buffer = buffer
    player.connect(gain!)
    player.start(0, offset)
  }

  const stop = () => {
    playing = false
    stopPlayer()
  }

  const now = () => {
    if (!playing || !player || output?.state !== "running") return undefined
    return output.currentTime - startedAt
  }

  const slice = (end: number) => {
    const window = new Float32Array(WINDOW)
    const from = end - WINDOW
    for (let i = Math.max(0, -from); i < WINDOW; i++) window[i] = track![from + i] ?? 0
    return window
  }

  const analyseLive = (analyser: AnalyserNode, sampleRate: number) => {
    analyser.getFloatTimeDomainData(waveform)
    const result = analyseSamples(waveform, sampleRate)
    const blend = (previous: number, next: number) => previous * LIVE_SMOOTHING + next * (1 - LIVE_SMOOTHING)
    audio.level = blend(audio.level, result.level)
    audio.bass = blend(audio.bass, result.bass)
    audio.mid = blend(audio.mid, result.mid)
    audio.treble = blend(audio.treble, result.treble)
    for (let k = 0; k < spectrum.length; k++) spectrum[k] = blend(spectrum[k]!, result.spectrum[k]!)
  }

  const analyse = () => {
    spectrum.fill(0)
    audio.level = audio.bass = audio.mid = audio.treble = 0
    if (!track) return

    const end = Math.round(props.time * SAMPLE_RATE)
    WEIGHTS.forEach((weight, i) => {
      const window = slice(end - i * HOP)
      if (i === 0) waveform.set(window)
      const result = analyseSamples(window, SAMPLE_RATE)
      const share = weight / WEIGHT_SUM
      audio.level += result.level * share
      audio.bass += result.bass * share
      audio.mid += result.mid * share
      audio.treble += result.treble * share
      for (let k = 0; k < spectrum.length; k++) spectrum[k]! += result.spectrum[k]! * share
    })
  }

  Object.defineProperty(props, "audio", {
    enumerable: true,
    get: () => {
      if (microphone && output) {
        if (performance.now() - liveAt >= LIVE_INTERVAL) {
          analyseLive(microphone.analyser, output.sampleRate)
          liveAt = performance.now()
        }
      } else if (analysedAt !== props.time) {
        analyse()
        analysedAt = props.time
      }
      return audio
    },
  })

  const closeMicrophone = () => {
    if (!microphone) return
    for (const track of microphone.stream.getTracks()) track.stop()
    microphone.input.disconnect()
    microphone = undefined
  }

  const clear = () => {
    stopPlayer()
    closeMicrophone()
    listen(false)
    track = undefined
    buffer = undefined
    state.trackDuration = undefined
    audio.duration = 0
    waveform.fill(0)
    spectrum.fill(0)
    audio.level = audio.bass = audio.mid = audio.treble = 0
    analysedAt = -1
    liveAt = -Infinity
  }

  const listenTo = (stream: MediaStream) => {
    const context = openOutput()
    const input = context.createMediaStreamSource(stream)
    const analyser = context.createAnalyser()
    analyser.fftSize = WINDOW
    input.connect(analyser)
    microphone = { stream, input, analyser }
  }

  const load = async (source: AudioSource | undefined) => {
    const run = ++loads
    clear()
    if (!source) {
      audio.state = "none"
      return
    }
    audio.state = "loading"
    try {
      if (source === "microphone") {
        const stream = await openMicrophone()
        if (run !== loads) {
          for (const track of stream.getTracks()) track.stop()
          return
        }
        audio.state = "ready"
        listenTo(stream)
        return
      }
      const decoded = await decode(source)
      if (run !== loads) return
      track = decoded.mono
      buffer = decoded.buffer
      state.trackDuration = buffer.duration
      audio.duration = buffer.duration
      audio.state = "ready"
      if (playing) start(props.time)
    } catch (error) {
      if (run !== loads) return
      audio.state = "error"
      onError(error)
    }
  }

  return {
    load,
    start,
    stop,
    now,
    destroy: () => {
      loads++
      playing = false
      clear()
      audio.state = "none"
      output?.close().catch(() => {})
      output = undefined
      gain = undefined
    },
    get volume() {
      return volume
    },
    set volume(value) {
      volume = Math.max(0, Number.isFinite(value) ? value : 1)
      applyVolume()
      onChange()
    },
    get muted() {
      return muted
    },
    set muted(value) {
      muted = value
      applyVolume()
      onChange()
    },
  }
}
