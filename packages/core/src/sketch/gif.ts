// Palette
// GIF frames can only use 256 colours. One palette is built for the whole recording, so colours don't shimmer between frames.

/** A GIF colour table and a way to turn pixels into indices into it. */
export interface Palette {
  /** The colours as `r, g, b` triplets, at most 256 of them. */
  colors: Uint8Array
  /** Returns the palette index for every pixel of RGBA `data`. Alpha is ignored. */
  map: (data: Uint8ClampedArray) => Uint8Array
}

/** Counts the colours of several frames, then builds one `Palette` from them. */
export interface ColorHistogram {
  /** Counts the colours of RGBA `data`, looking at every `step`-th pixel only. */
  add: (data: Uint8ClampedArray, step?: number) => void
  /** Picks at most `maxColors` colours by median cut. */
  palette: (maxColors?: number) => Palette
}

// Colours are counted in 5 bits per channel: 32,768 boxes, small enough to keep and precise enough for 256 colours.
const BINS = 1 << 15

const keyOf = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)

// Channel 0, 1 or 2 (r, g, b) of a key, from 0 to 31.
const channelOf = (key: number, channel: number) => (key >> (10 - channel * 5)) & 31

interface Box {
  start: number
  end: number
  count: number
  channel: number
  range: number
}

/**
 * Creates a `ColorHistogram`. Internal: recording adds a sample of every frame, then encodes them all with one palette.
 *
 * @example
 * const histogram = createHistogram()
 * histogram.add(context.getImageData(0, 0, width, height).data, 16)
 * const { colors, map } = histogram.palette()
 */
export function createHistogram(): ColorHistogram {
  const counts = new Uint32Array(BINS)
  const sums = new Float64Array(BINS * 3)

  const add = (data: Uint8ClampedArray, step = 1) => {
    for (let i = 0; i < data.length; i += 4 * step) {
      const r = data[i]!
      const g = data[i + 1]!
      const b = data[i + 2]!
      const key = keyOf(r, g, b)
      counts[key]!++
      sums[key * 3]! += r
      sums[key * 3 + 1]! += g
      sums[key * 3 + 2]! += b
    }
  }

  const palette = (maxColors = 256): Palette => {
    const keys: number[] = []
    for (let key = 0; key < BINS; key++) if (counts[key]) keys.push(key)

    // Median cut: keep splitting the box with the most pixels times its widest side, at its median pixel.

    const measure = (start: number, end: number): Box => {
      const min = [31, 31, 31]
      const max = [0, 0, 0]
      let count = 0
      for (let i = start; i < end; i++) {
        const key = keys[i]!
        count += counts[key]!
        for (let c = 0; c < 3; c++) {
          const v = channelOf(key, c)
          if (v < min[c]!) min[c] = v
          if (v > max[c]!) max[c] = v
        }
      }
      const ranges = [max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!]
      const range = Math.max(...ranges)
      return { start, end, count, channel: ranges.indexOf(range), range }
    }

    const boxes = keys.length ? [measure(0, keys.length)] : []

    while (boxes.length < maxColors) {
      let best = -1
      let bestScore = 0
      boxes.forEach((box, i) => {
        const score = box.count * box.range
        if (box.end - box.start > 1 && score > bestScore) [best, bestScore] = [i, score]
      })
      if (best === -1) break

      const { start, end, count, channel } = boxes[best]!
      const part = keys.slice(start, end).sort((a, b) => channelOf(a, channel) - channelOf(b, channel))
      part.forEach((key, i) => (keys[start + i] = key))

      let split = start + 1
      for (let seen = 0, i = start; i < end - 1; i++) {
        seen += counts[keys[i]!]!
        split = i + 1
        if (seen >= count / 2) break
      }
      boxes.splice(best, 1, measure(start, split), measure(split, end))
    }

    // Each box becomes the average colour of its pixels, and every key in it points to that colour.

    const colors = new Uint8Array(boxes.length * 3)
    const lookup = new Int16Array(BINS).fill(-1)
    boxes.forEach((box, index) => {
      const total = [0, 0, 0]
      for (let i = box.start; i < box.end; i++) {
        const key = keys[i]!
        for (let c = 0; c < 3; c++) total[c]! += sums[key * 3 + c]!
        lookup[key] = index
      }
      for (let c = 0; c < 3; c++) colors[index * 3 + c] = Math.round(total[c]! / box.count)
    })

    // Colours that were never sampled get the nearest palette colour, found once per key.

    const nearest = (r: number, g: number, b: number) => {
      let best = 0
      let bestDistance = Infinity
      for (let i = 0; i < colors.length; i += 3) {
        const distance = (colors[i]! - r) ** 2 + (colors[i + 1]! - g) ** 2 + (colors[i + 2]! - b) ** 2
        if (distance < bestDistance) [best, bestDistance] = [i / 3, distance]
      }
      return best
    }

    const map = (data: Uint8ClampedArray) => {
      const indices = new Uint8Array(data.length / 4)
      for (let p = 0, i = 0; i < data.length; p++, i += 4) {
        const r = data[i]!
        const g = data[i + 1]!
        const b = data[i + 2]!
        const key = keyOf(r, g, b)
        if (lookup[key] === -1) lookup[key] = nearest(r, g, b)
        indices[p] = lookup[key]!
      }
      return indices
    }

    return { colors, map }
  }

  return { add, palette }
}

// Writer

/** Options for `createGifWriter`. */
export interface GifWriterOptions {
  /** Seconds each frame stays on screen, usually `1 / fps`. */
  delay: number
  /** Play forever; `false` plays once. Default: `true`. */
  loop?: boolean
}

/** Writes an animated GIF one frame at a time. */
export interface GifWriter {
  /** Adds a frame as palette indices, one per pixel, row by row. */
  addFrame: (indices: Uint8Array) => void
  /** Ends the file and returns it. */
  finish: () => Blob
}

/**
 * Creates a `GifWriter` for frames of one size and one palette. Internal: recording feeds it every frame.
 *
 * @example
 * const writer = createGifWriter(width, height, palette.colors, { delay: 1 / 30 })
 * writer.addFrame(palette.map(context.getImageData(0, 0, width, height).data))
 * const gif = writer.finish()
 */
export function createGifWriter(
  width: number,
  height: number,
  colors: Uint8Array,
  { delay, loop = true }: GifWriterOptions,
): GifWriter {
  const parts: Uint8Array<ArrayBuffer>[] = []
  const write = (...bytes: number[]) => parts.push(new Uint8Array(bytes))
  const u16 = (n: number) => [n & 0xff, (n >> 8) & 0xff]

  // The colour table must hold a power of two colours (2 to 256): `bits` is that power.
  const bits = Math.max(1, Math.ceil(Math.log2(colors.length / 3)))
  const table = new Uint8Array(3 << bits)
  table.set(colors)

  write(...[..."GIF89a"].map((c) => c.charCodeAt(0)), ...u16(width), ...u16(height), 0xf0 | (bits - 1), 0, 0)
  parts.push(table)

  // NETSCAPE2.0 extension: loop forever
  if (loop) write(0x21, 0xff, 0x0b, ...[..."NETSCAPE2.0"].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0)

  let frame = 0
  const delayOf = (i: number) => Math.round((i + 1) * delay * 100) - Math.round(i * delay * 100)

  const addFrame = (indices: Uint8Array) => {
    if (indices.length !== width * height) throw new Error("[canvascraft] GIF frame has the wrong size")
    write(0x21, 0xf9, 4, 0, ...u16(delayOf(frame++)), 0, 0)
    write(0x2c, 0, 0, 0, 0, ...u16(width), ...u16(height), 0)
    const minCodeSize = Math.max(2, bits)
    write(minCodeSize)
    const data = compress(indices, minCodeSize)
    for (let i = 0; i < data.length; i += 255) {
      const block = data.subarray(i, i + 255)
      write(block.length)
      parts.push(block)
    }
    write(0)
  }

  const finish = () => {
    write(0x3b)
    return new Blob(parts, { type: "image/gif" })
  }

  return { addFrame, finish }
}

// LZW

const MAX_CODES = 4096

const compress = (indices: Uint8Array, minCodeSize: number) => {
  const clear = 1 << minCodeSize
  const end = clear + 1
  const codes = new Int16Array(MAX_CODES * 256).fill(-1)
  let next = end + 1
  let codeSize = minCodeSize + 1

  let out = new Uint8Array(4096)
  let length = 0
  let buffer = 0
  let bufferBits = 0

  const push = (byte: number) => {
    if (length === out.length) {
      const bigger = new Uint8Array(out.length * 2)
      bigger.set(out)
      out = bigger
    }
    out[length++] = byte
  }

  const emit = (code: number) => {
    buffer |= code << bufferBits
    bufferBits += codeSize
    while (bufferBits >= 8) {
      push(buffer & 0xff)
      buffer >>= 8
      bufferBits -= 8
    }
  }

  emit(clear)
  let prefix = indices[0] ?? 0
  for (let i = 1; i < indices.length; i++) {
    const index = indices[i]!
    const key = prefix * 256 + index
    const code = codes[key]!
    if (code !== -1) {
      prefix = code
      continue
    }
    emit(prefix)
    if (next < MAX_CODES) {
      codes[key] = next++
      if (next > 1 << codeSize && codeSize < 12) codeSize++
    } else {
      emit(clear)
      codes.fill(-1)
      next = end + 1
      codeSize = minCodeSize + 1
    }
    prefix = index
  }
  emit(prefix)
  emit(end)
  if (bufferBits > 0) push(buffer & 0xff)
  return out.subarray(0, length)
}
