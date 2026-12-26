import { describe, expect, it } from "vitest"
import { writeMp4 } from "./mp4"

import type { Mp4Audio, Mp4Frame } from "./mp4"

const write = async (frames: Mp4Frame[], audio?: Mp4Audio) => {
  const file = writeMp4({ width: 64, height: 32, fps: 30, description: new Uint8Array([1, 2, 3]), frames }, audio)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const view = new DataView(bytes.buffer)
  const names = new TextDecoder("latin1").decode(bytes)
  const rows = (type: string, columns: number, track = 0) => {
    const at = names.indexOf(type, names.split("trak", track + 1).join("trak").length) + 8
    const count = view.getUint32(at)
    return Array.from({ length: count }, (_, row) =>
      Array.from({ length: columns }, (_, column) => view.getUint32(at + 4 + (row * columns + column) * 4)),
    )
  }
  return { bytes, names, rows }
}

const frame = (position: number, size: number, key = false): Mp4Frame => ({
  data: new Uint8Array(size).fill(position + 1),
  frame: position,
  key,
})

describe("writeMp4", () => {
  it("points at the data of every frame", async () => {
    const frames = [frame(0, 5, true), frame(1, 3), frame(2, 8, true)]
    const { bytes, rows } = await write(frames)

    rows("co64", 2).forEach(([, offset], i) => {
      const { data } = frames[i]!
      expect(bytes.slice(offset, offset! + data.length)).toEqual(data)
    })
    expect(rows("stss", 1)).toEqual([[1], [3]])
  })

  it("leaves out reordering when frames come in order", async () => {
    const { names, rows } = await write([frame(0, 1, true), frame(1, 1)])
    expect(names).not.toContain("ctts")
    expect(rows("elst", 3)).toEqual([[67, 0, 0x10000]])
  })

  it("restores the order of frames the encoder moved", async () => {
    const { rows } = await write([frame(0, 1, true), frame(2, 1), frame(1, 1), frame(3, 1)])
    expect(rows("ctts", 2)).toEqual([
      [1, 1000],
      [1, 2000],
      [1, 0],
      [1, 1000],
    ])
    expect(rows("elst", 3)).toEqual([[133, 1000, 0x10000]])
  })

  it("stores the sound next to the picture it plays with", async () => {
    const frames = [frame(0, 5, true), frame(1, 3)]
    const packets = [new Uint8Array(4).fill(7), new Uint8Array(6).fill(8), new Uint8Array(2).fill(9)]
    const { bytes, rows } = await write(frames, {
      codec: "aac",
      sampleRate: 48000,
      channels: 2,
      description: new Uint8Array([0x11, 0x90]),
      packets,
      packetLength: 1024,
      skip: 1024,
      length: 1600,
    })

    const offsets = rows("co64", 2, 1).map(([, offset]) => offset!)
    offsets.forEach((offset, i) => {
      expect(bytes.slice(offset, offset + packets[i]!.length)).toEqual(packets[i])
    })
    expect(offsets[1]).toBeLessThan(rows("co64", 2, 0)[1]![1]!)
    expect(rows("elst", 3, 1)).toEqual([[33, 1024, 0x10000]])
  })

  it("refuses to write a video without frames", () => {
    expect(() => writeMp4({ width: 64, height: 32, fps: 30, description: new Uint8Array(), frames: [] })).toThrow(
      "at least one frame",
    )
  })
})
