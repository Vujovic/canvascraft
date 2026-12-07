import type { ContextType, SketchSettings } from "./types"

export interface Timing {
  time: number
  frame: number
  playhead: number
  fps: number
  duration: number
  totalFrames: number
  ended: boolean
}

export function computeTiming(rawTime: number, settings: SketchSettings<ContextType>): Timing {
  const fps = settings.fps ?? 60
  const duration = settings.duration ?? Infinity
  const loop = settings.loop ?? true

  let time = Math.max(0, rawTime)
  let ended = false

  if (time >= duration) {
    if (loop) time %= duration
    else {
      time = duration
      ended = true
    }
  }

  return {
    time,
    frame: Math.floor(time * fps + 1e-6), // 1e-6 guards from float errors
    playhead: Number.isFinite(duration) ? time / duration : 0,
    fps,
    duration,
    totalFrames: Number.isFinite(duration) ? Math.ceil(duration * fps - 1e-6) : Infinity, // 1e-6 guards from float errors
    ended,
  }
}
