/** One encoded frame, in the order the encoder produced it. */
export interface Mp4Frame {
  data: Uint8Array
  /** Position in the animation, from `0`. Encoders may produce frames in a different order than they're shown. */
  frame: number
  /** Whether the frame can be decoded on its own, so players can seek to it. */
  key: boolean
}

/** The picture of an MP4 file: H.264 frames at a fixed frame rate. */
export interface Mp4Video {
  /** Width in pixels. */
  width: number
  /** Height in pixels. */
  height: number
  fps: number
  /** The H.264 setup data (`avcC`) that `VideoEncoder` gives with its first frame. */
  description: Uint8Array
  frames: Mp4Frame[]
}

/** The sound of an MP4 file: AAC or Opus packets that all hold the same number of samples. */
export interface Mp4Audio {
  codec: "aac" | "opus"
  /** Samples per second. Always `48000` for Opus. */
  sampleRate: number
  channels: number
  /** The codec's setup data that `AudioEncoder` gives with its first packet. */
  description: Uint8Array
  packets: Uint8Array[]
  /** Samples in each packet: `1024` for AAC, usually `960` for Opus. */
  packetLength: number
  /** Samples to leave out at the start. Encoders put a short silence there. */
  skip: number
  /** Samples to play after `skip`. */
  length: number
}

interface Track {
  /** Ticks per second, the unit of `step` and `skip`. */
  ticks: number
  /** Ticks each sample lasts. */
  step: number
  /** Ticks to leave out at the start. */
  skip: number
  /** Seconds the track plays. */
  duration: number
  samples: Uint8Array[]
  handler: "vide" | "soun"
  header: Bytes
  entry: Bytes
  volume: number
  size: [width: number, height: number]
  /** Tables only this kind of track has. */
  tables: Bytes[]
}

type Bytes = Uint8Array | number[]

const FRAME_TICKS = 1000
const MOVIE_TICKS = 1000
const MDAT_HEADER = 16

const u16 = (n: number) => [(n >> 8) & 255, n & 255]
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const u64 = (n: number) => [...u32(Math.floor(n / 2 ** 32)), ...u32(n)]
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0))
const zeros = (count: number) => new Array<number>(count).fill(0)

const MATRIX = [0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].flatMap(u32)

const join = (parts: Bytes[]) => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

const box = (type: string, ...parts: Bytes[]) => {
  const body = join(parts)
  return join([u32(body.length + 8), ascii(type), body])
}

const fullBox = (type: string, flags: number, ...parts: Bytes[]) => box(type, u32(flags), ...parts)

const table = (type: string, rows: number[][]) => fullBox(type, 0, u32(rows.length), join(rows))

const videoTrack = ({ width, height, fps, description, frames }: Mp4Video): Track => {
  const delay = frames.reduce((most, { frame }, i) => Math.max(most, i - frame), 0)
  const keys = frames.flatMap(({ key }, i) => (key ? [u32(i + 1)] : []))
  const shifts = frames.map(({ frame }, i) => [...u32(1), ...u32((frame - i + delay) * FRAME_TICKS)])
  return {
    ticks: Math.round(fps * FRAME_TICKS),
    step: FRAME_TICKS,
    skip: delay * FRAME_TICKS,
    duration: frames.length / fps,
    samples: frames.map(({ data }) => data),
    handler: "vide",
    header: fullBox("vmhd", 1, zeros(8)),
    entry: box(
      "avc1",
      [...zeros(6), ...u16(1), ...zeros(16), ...u16(width), ...u16(height)],
      [...u32(0x480000), ...u32(0x480000), ...zeros(4), ...u16(1), ...zeros(32), ...u16(24), ...u16(0xffff)],
      box("avcC", description),
    ),
    volume: 0,
    size: [width, height],
    tables: [table("stss", keys), ...(delay > 0 ? [table("ctts", shifts)] : [])],
  }
}

const descriptor = (tag: number, ...parts: Bytes[]) => {
  const body = join(parts)
  return join([[tag, body.length], body])
}

const aacSetup = ({ description, packets, packetLength, sampleRate }: Mp4Audio) => {
  const bytes = packets.reduce((sum, packet) => sum + packet.length, 0)
  const bitrate = u32(Math.round((bytes * 8 * sampleRate) / (packets.length * packetLength)))
  const decoder = descriptor(4, [0x40, 0x15, ...zeros(3)], bitrate, bitrate, descriptor(5, description))
  return fullBox("esds", 0, descriptor(3, [...u16(1), 0], decoder, descriptor(6, [2])))
}

const opusSetup = ({ description, channels }: Mp4Audio) => {
  const head = new DataView(description.buffer, description.byteOffset, description.byteLength)
  const preSkip = u16(head.getUint16(10, true))
  const inputRate = u32(head.getUint32(12, true))
  return box("dOps", [0, channels, ...preSkip, ...inputRate, ...u16(head.getInt16(16, true)), 0])
}

const audioTrack = (audio: Mp4Audio): Track => {
  const { codec, sampleRate, channels, packets, packetLength, skip, length } = audio
  return {
    ticks: sampleRate,
    step: packetLength,
    skip,
    duration: length / sampleRate,
    samples: packets,
    handler: "soun",
    header: fullBox("smhd", 0, zeros(4)),
    entry: box(
      codec === "aac" ? "mp4a" : "Opus",
      [...zeros(6), ...u16(1), ...zeros(8), ...u16(channels), ...u16(16), ...zeros(4), ...u32(sampleRate * 0x10000)],
      codec === "aac" ? aacSetup(audio) : opusSetup(audio),
    ),
    volume: 0x100,
    size: [0, 0],
    tables: [],
  }
}

const movieTime = (seconds: number) => u32(Math.round(seconds * MOVIE_TICKS))

const trackBox = (track: Track, id: number, offsets: number[]) => {
  const { ticks, step, skip, samples, size, volume } = track
  const duration = movieTime(track.duration)
  const count = u32(samples.length)
  return box(
    "trak",
    fullBox(
      "tkhd",
      3,
      [...zeros(8), ...u32(id), ...zeros(4), ...duration, ...zeros(12), ...u16(volume), ...zeros(2)],
      [...MATRIX, ...size.flatMap((pixels) => u32(pixels * 0x10000))],
    ),
    box("edts", table("elst", [[...duration, ...u32(skip), ...u32(0x10000)]])),
    box(
      "mdia",
      fullBox("mdhd", 0, zeros(8), u32(ticks), u32(samples.length * step), u16(0x55c4), zeros(2)),
      fullBox("hdlr", 0, zeros(4), ascii(track.handler), zeros(12), ascii("canvascraft\0")),
      box(
        "minf",
        track.header,
        box("dinf", fullBox("dref", 0, u32(1), fullBox("url ", 1))),
        box(
          "stbl",
          fullBox("stsd", 0, u32(1), track.entry),
          table("stts", [[...count, ...u32(step)]]),
          ...track.tables,
          table("stsc", [[...u32(1), ...u32(1), ...u32(1)]]),
          fullBox("stsz", 0, u32(0), count, join(samples.map((data) => u32(data.length)))),
          table("co64", offsets.map(u64)),
        ),
      ),
    ),
  )
}

const movieBox = (tracks: Track[], offsets: number[][]) =>
  box(
    "moov",
    fullBox(
      "mvhd",
      0,
      [...zeros(8), ...u32(MOVIE_TICKS), ...movieTime(Math.max(...tracks.map(({ duration }) => duration)))],
      [...u32(0x10000), ...u16(0x100), ...zeros(10), ...MATRIX, ...zeros(24), ...u32(tracks.length + 1)],
    ),
    ...tracks.map((track, i) => trackBox(track, i + 1, offsets[i]!)),
  )

/**
 * Puts encoded frames, and the sound if there is any, into an MP4 file. Internal: the browser does the encoding, this
 * only writes the file around it. The index comes first, and picture and sound that play together sit together, so a
 * video on a web page starts playing before it's fully downloaded.
 *
 * @example
 * const file = writeMp4({ width: 1920, height: 1080, fps: 60, description, frames })
 */
export function writeMp4(video: Mp4Video, audio?: Mp4Audio): Blob {
  if (video.frames.length === 0) throw new Error("[canvascraft] An MP4 needs at least one frame")

  const tracks = [videoTrack(video), ...(audio?.packets.length ? [audioTrack(audio)] : [])]
  const queue = tracks
    .flatMap(({ samples, step, ticks }, track) =>
      samples.map((data, index) => ({ data, track, index, time: (index * step) / ticks })),
    )
    .sort((a, b) => a.time - b.time)

  const type = box("ftyp", ascii("isom"), u32(0x200), ascii("isomiso2avc1mp41"))
  const offsets = tracks.map(({ samples }) => samples.map(() => 0))
  const start = type.length + movieBox(tracks, offsets).length + MDAT_HEADER

  let end = start
  for (const { data, track, index } of queue) {
    offsets[track]![index] = end
    end += data.length
  }

  const header = new Uint8Array([...u32(1), ...ascii("mdat"), ...u64(end - start + MDAT_HEADER)])
  const parts = [type, movieBox(tracks, offsets), header, ...queue.map(({ data }) => data)]
  return new Blob(parts as BlobPart[], { type: "video/mp4" })
}
