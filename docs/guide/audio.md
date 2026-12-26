<script setup>
import cyberpunk from "./audio/cyberpunk"
</script>

# Audio

Give a sketch a track and it plays along: play, pause, seek and looping move the sound with the picture. The sketch
can also listen to the track, or to the microphone, and react to how loud it is, from the deep bass up to the hi-hats.

<div style="height: 460px">
  <ClientOnly>
    <Sketch :sketch="cyberpunk" panel />
  </ClientOnly>
</div>

Open the panel with **+** and press **Play**. The circle swells with the bass, the ring of lines is the spectrum,
mirrored, from low at the top to high at the bottom, and the six small dots light up with the treble.

## Add a track

Point `audio` at a file. The track plays from the sketch's `time`, and without a `duration` the track's length
becomes the duration, so `playhead` and recording work straight away.

```ts
const cyberpunk = defineSketch({
  settings: { animate: true, audio: "/audio/cyberpunk.mp3" },
  sketch: () => {
    return ({ context, width, height, audio }) => {
      const radius = 80 + audio.bass * 120
      context.beginPath()
      context.arc(width / 2, height / 2, radius, 0, Math.PI * 2)
      context.fill()
    }
  },
})
```

`audio` also takes a `File` or a `Blob`, such as one from a file input. MP3, AAC (`.m4a`) and WAV play in every
browser. The sketch waits for the track to load before its first frame.

## React to it

`props.audio` says how loud the track is at the current `time`. Every number goes from 0 (silent) to 1.

| Prop       | What it measures                                                 |
| ---------- | ---------------------------------------------------------------- |
| `level`    | Overall loudness. Most music sits around 0.2 to 0.5              |
| `bass`     | 20 to 250 Hz: kick drums and bass lines                          |
| `mid`      | 250 to 2,000 Hz: voices and most instruments                     |
| `treble`   | 2,000 to 16,000 Hz: hi-hats, cymbals and air                     |
| `spectrum` | 1024 values from low to high, each about 21.5 Hz wide            |
| `waveform` | The last 2048 samples, from -1 to 1, for drawing the wave itself |
| `state`    | `"none"`, `"loading"`, `"ready"`, `"blocked"` or `"error"`       |
| `duration` | The track's length in seconds, or 0 until it's ready             |

The values come from the track itself, not from the speakers, so the same `time` always gives the same values. That
means they also work while paused, after a seek, and in recordings, which draw frames faster or slower than real time.
They're lightly smoothed, so shapes move without flickering. Sketches that never read `props.audio` don't pay for
any of this.

The spectrum's low end is crowded with the sounds you notice most, so spread its bins out when you draw it. The demo
picks them on a curve, so the bass gets as much room as the higher notes:

```ts
const bin = Math.round(2 * Math.pow(100, step / (ticks / 2))) // from bin 2 up to bin 200
const value = audio.spectrum[bin] ?? 0
```

## Playback

Play, pause, seek and the loop all move the track with the sketch, and the panel's timeline moves both: let go of it and
the music plays on from there. While the sound plays, the sketch takes its time from the audio clock, so the picture
can't drift away from what you hear. The track starts slightly ahead, by the output delay of the speakers or headphones,
so Bluetooth headphones stay in sync too.

If `duration` is shorter than the track, the loop starts the track over. If it's longer, the rest is silent.

## The first click

Browsers keep a page silent until the person clicks or presses a key on it. Pressing play or <kbd>Space</kbd> counts,
so most of the time you won't notice. A sketch that starts playing on its own runs without sound, with
`audio.state` set to `"blocked"`, and the sound comes in, in step with the picture, on the next click or key press
anywhere on the page.

The [params panel](./panel) gets a speaker button for sketches with audio. It opens a volume slider with a mute button,
or turns the sound on while the browser keeps it off.

## Volume and other tracks

`manager.audio` changes the volume, mutes and swaps the source. Volume and mute only change what you hear, not
`props.audio`, so muting doesn't flatten your sketch.

```ts
manager.audio.volume = 0.5
manager.audio.muted = true

input.addEventListener("change", async () => {
  await manager.audio.setSource(input.files![0])
})
```

`setSource` resolves once the new track is ready. Passing `undefined` removes the audio, and so does
`manager.update({ audio: undefined })`.

## Microphone

Set `audio: "microphone"` to react to live sound instead. The browser asks for permission first, and only allows it
on HTTPS pages and on `localhost`.

```ts
const listen = defineSketch({
  settings: { animate: true, audio: "microphone" },
  sketch: () => {
    return ({ context, width, height, audio }) => {
      context.fillRect(0, height * (1 - audio.level), width, height * audio.level)
    }
  },
})
```

The microphone isn't played back, so there's no echo, and it doesn't follow the sketch's time. It can't be recorded
either: recordings aren't made in real time, so `record()` throws.

## Record with sound

[Record](./export#record-an-animation) the sketch and the MP4 has the track in it, in step with the picture. The sound
starts at the beginning of the track and is always at full volume: `manager.audio.volume` and `muted` only change what
you hear on the page.

Some browsers, like Firefox and those on Linux, can't make AAC, the sound format most players expect. The video then
has Opus sound, which browsers and VLC play, but QuickTime may play it silently. If the browser can't encode sound at
all, the MP4 is silent. Both show a message in the [params panel](./panel), and `manager.onWarning` gets it too.

GIFs, zips and single frames are silent, because they can't carry sound.

## Errors

A track that can't load, or a microphone that's denied or missing, doesn't stop the sketch. `audio.state` becomes
`"error"` and `manager.onError` gets the reason, like errors from exports started with a hotkey.

## Source

<<< ./audio/cyberpunk.ts
