import { computeTiming } from "./timing"

import type { ParamSchema } from "../params/params"
import type { SketchState } from "./state"
import type { ContextType } from "./types"

// The longest `deltaTime` a frame can have, in seconds, so a long pause (like a hidden tab) doesn't jump ahead.
const MAX_DELTA = 0.1

/** Plays, pauses and seeks the sketch, and schedules every animation frame. */
export interface Loop {
  /** Starts playing from the current time, or from 0 if the sketch has ended. Does nothing while recording. */
  play: () => void
  /** Stops playing. Rendering on demand still works. */
  pause: () => void
  /** Plays when paused, pauses when playing. */
  togglePlay: () => void
  /** Jumps to `time` (in seconds) and renders once. Does nothing while recording. */
  seek: (time: number) => void
  /** Sets the time and copies the timing into `props`. Pauses when the sketch has ended. */
  setTime: (rawTime: number) => void
  /** Renders on the next frame, at most once per frame. Does nothing while playing, as the loop renders anyway. */
  requestRender: () => void
  /** Pauses and cancels a requested render. */
  stop: () => void
}

/** Callbacks the loop uses to draw and to tell listeners that `props` changed. */
export interface LoopCallbacks {
  render: () => void
  notify: () => void
}

/** Creates the `Loop`. Internal: `createSketch` exposes its functions on the manager and on `props`. */
export function createLoop<T extends ContextType, P extends ParamSchema>(
  state: SketchState<T, P>,
  { render, notify }: LoopCallbacks,
): Loop {
  const { props } = state

  let rafId = 0
  let pendingRender = 0
  let lastNow = 0
  let accumulated = 0

  // Timing

  const setTime = (rawTime: number) => {
    const { ended, ...timing } = computeTiming(rawTime, state.settings)
    Object.assign(props, timing)
    if (ended) pause()
  }

  // Frames
  // `accumulated` collects time between frames, so `fps` can skip frames until enough time has passed.
  // The 2 ms margin stops a 60 fps sketch on a 60 Hz screen from skipping frames that arrive slightly early.

  const tick = (now: number) => {
    rafId = requestAnimationFrame(tick)

    accumulated += (now - lastNow) / 1000
    lastNow = now

    if (state.settings.fps && accumulated < 1 / state.settings.fps - 0.002) return

    props.deltaTime = Math.min(accumulated, MAX_DELTA)
    accumulated = 0
    setTime(props.time + props.deltaTime)
    render()
  }

  const requestRender = () => {
    if (props.playing || pendingRender) return
    pendingRender = requestAnimationFrame(() => {
      pendingRender = 0
      render()
    })
  }

  // Playback

  const play = () => {
    if (props.playing || props.recording) return
    if (props.time >= props.duration) setTime(0)
    props.playing = true
    lastNow = performance.now()
    accumulated = 0
    cancelAnimationFrame(pendingRender)
    pendingRender = 0
    rafId = requestAnimationFrame(tick)
    notify()
  }

  const pause = () => {
    props.playing = false
    cancelAnimationFrame(rafId)
    notify()
  }

  const seek = (time: number) => {
    if (props.recording) return
    props.deltaTime = 0
    setTime(time)
    render()
  }

  return {
    play,
    pause,
    togglePlay: () => (props.playing ? pause() : play()),
    seek,
    setTime,
    requestRender,
    stop: () => {
      pause()
      cancelAnimationFrame(pendingRender)
      pendingRender = 0
    },
  }
}
