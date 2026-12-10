import { describe, expect, it } from "vitest"

import * as geometry from "./geometry"

import type { Box, Path } from "./geometry"

const square: Path = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
]
const box: Box = [
  [0, 0],
  [10, 10],
]

describe("measuring", () => {
  it("finds bounds, lengths and areas", () => {
    expect(
      geometry.bounds([
        [3, -1],
        [-2, 4],
        [5, 2],
      ]),
    ).toEqual([
      [-2, -1],
      [5, 4],
    ])
    expect(() => geometry.bounds([])).toThrow(/at least one point/)
    expect(geometry.pathLength(square)).toBe(30)
    expect(geometry.pathLength(square, true)).toBe(40)
    expect(geometry.polygonArea(square)).toBe(100)
    expect(geometry.polygonArea([...square].reverse())).toBe(-100)
  })

  it("tests points against a polygon", () => {
    expect(geometry.pointInPolygon([5, 5], square)).toBe(true)
    expect(geometry.pointInPolygon([15, 5], square)).toBe(false)
  })
})

describe("cleanup", () => {
  it("removes duplicate and collinear points", () => {
    expect(
      geometry.removeDuplicatePoints([
        [0, 0],
        [0, 0],
        [1, 1],
        [1, 1],
      ]),
    ).toEqual([
      [0, 0],
      [1, 1],
    ])
    expect(
      geometry.removeCollinearPoints([
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
      ]),
    ).toEqual([
      [0, 0],
      [2, 0],
      [2, 1],
    ])
    expect(
      geometry.removeCollinearPoints([
        [0, 0],
        [2, 0],
        [1, 0],
      ]),
    ).toEqual([
      [0, 0],
      [2, 0],
      [1, 0],
    ])
    expect(geometry.arePointsCollinear([0, 0], [1, 1], [3, 3])).toBe(true)
  })
})

describe("clipping", () => {
  it("clips polylines to a box, splitting lines that leave and return", () => {
    const zigzag: Path = [
      [-5, 5],
      [5, 5],
      [5, 15],
      [8, 15],
      [8, 5],
    ]
    expect(geometry.clipPolylinesToBox([zigzag], box)).toEqual([
      [
        [0, 5],
        [5, 5],
        [5, 10],
      ],
      [
        [8, 10],
        [8, 5],
      ],
    ])
    expect(
      geometry.clipPolylinesToBox(
        [
          [
            [20, 20],
            [30, 30],
          ],
        ],
        box,
      ),
    ).toEqual([])
  })

  it("clips polylines to a circle", () => {
    const [line] = geometry.clipPolylinesToCircle(
      [
        [
          [-10, 0],
          [10, 0],
        ],
      ],
      [0, 0],
      5,
    )
    expect(line).toEqual([
      [-5, 0],
      [5, 0],
    ])
  })

  it("clips a polygon to a box and stays closed", () => {
    const shifted: Path = square.map(([x, y]) => [x + 5, y + 5])
    const clipped = geometry.clipPolygonToBox(shifted, box)
    expect(geometry.polygonArea(clipped)).toBe(25)
    expect(
      geometry.clipPolygonToBox(
        square.map(([x, y]) => [x + 50, y]),
        box,
      ),
    ).toEqual([])
  })
})

describe("hatching", () => {
  it("fills a box with evenly spaced lines inside it", () => {
    const lines = geometry.hatchLines(box, 0, 2)
    expect(lines.map(([a]) => a[1])).toEqual([1, 3, 5, 7, 9])
    for (const [a, b] of lines) {
      for (const [x, y] of [a, b]) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(10)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(10)
      }
    }
  })

  it("hatches a polygon, leaving holes empty", () => {
    const hole: Path = [
      [4, 4],
      [6, 4],
      [6, 6],
      [4, 6],
    ]
    const lines = geometry.hatchPolygon([square, hole], 0, 1)
    const covered = lines.reduce((sum, [a, b]) => sum + Math.abs(b[0] - a[0]), 0)
    expect(covered).toBeCloseTo(100 - 2 * 2)
    expect(() => geometry.hatchPolygon(square, 0, 0)).toThrow(/spacing/)
  })

  it("hatches at an angle", () => {
    const lines = geometry.hatchPolygon(square, Math.PI / 4, 1)
    expect(lines.length).toBeGreaterThan(10)
    for (const [a, b] of lines) expect(Math.abs(b[1] - a[1] - (b[0] - a[0]))).toBeLessThan(1e-9)
  })
})

describe("curves", () => {
  const [a, b, c, d] = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
  ] as const

  it("bezierPoint starts and ends on the end points and matches the formula in between", () => {
    expect(geometry.bezierPoint(a, b, c, d, 0)).toEqual([0, 0])
    expect(geometry.bezierPoint(a, b, c, d, 1)).toEqual([10, 0])
    expect(geometry.bezierPoint(a, b, c, d, 0.5)).toEqual([5, 7.5])
  })

  it("bezierTangent points along the control handles at the ends", () => {
    expect(geometry.bezierTangent(a, b, c, d, 0)).toEqual([0, 30])
    expect(geometry.bezierTangent(a, b, c, d, 0.5)).toEqual([15, 0])
    expect(geometry.bezierTangent(a, b, c, d, 1)).toEqual([0, -30])
  })

  it("bezierTangent matches the slope between nearby points", () => {
    const h = 1e-6
    const [x0, y0] = geometry.bezierPoint(a, b, c, d, 0.3 - h)
    const [x1, y1] = geometry.bezierPoint(a, b, c, d, 0.3 + h)
    const [tx, ty] = geometry.bezierTangent(a, b, c, d, 0.3)
    expect(tx).toBeCloseTo((x1 - x0) / (2 * h), 4)
    expect(ty).toBeCloseTo((y1 - y0) / (2 * h), 4)
  })
})

describe("catmull-rom spans", () => {
  const [a, b, c, d] = [
    [0, 0],
    [10, 10],
    [25, 5],
    [30, 20],
  ] as const

  it("curvePoint runs from the second point to the third", () => {
    expect(geometry.curvePoint(a, b, c, d, 0)).toEqual([10, 10])
    expect(geometry.curvePoint(a, b, c, d, 1)).toEqual([25, 5])
    expect(geometry.curvePoint([0, 0], [10, 0], [20, 0], [30, 0], 0.5)).toEqual([15, 0])
  })

  it("curvePoint lands on the line catmullRom draws", () => {
    const drawn = geometry.catmullRom([a, b, c, d], 4)
    expect(geometry.curvePoint(a, b, c, d, 0.25)).toEqual(drawn[5])
    expect(geometry.curvePoint(a, b, c, d, 0.5)).toEqual(drawn[6])
  })

  it("curveTangent matches the slope between nearby points", () => {
    const [sx, sy] = geometry.curveTangent([0, 0], [10, 0], [20, 0], [30, 0], 0.5)
    expect(sx).toBeCloseTo(10)
    expect(sy).toBeCloseTo(0)
    const h = 1e-6
    for (const t of [0, 0.3, 0.8, 1]) {
      const [x0, y0] = geometry.curvePoint(a, b, c, d, t - h)
      const [x1, y1] = geometry.curvePoint(a, b, c, d, t + h)
      const [tx, ty] = geometry.curveTangent(a, b, c, d, t)
      expect(tx).toBeCloseTo((x1 - x0) / (2 * h), 4)
      expect(ty).toBeCloseTo((y1 - y0) / (2 * h), 4)
    }
  })
})

describe("smoothing and resampling", () => {
  it("chaikin cuts corners and keeps open end points", () => {
    const smooth = geometry.chaikin(
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
      1,
    )
    expect(smooth).toEqual([
      [0, 0],
      [2.5, 0],
      [7.5, 0],
      [10, 2.5],
      [10, 7.5],
      [10, 10],
    ])
    expect(geometry.chaikin(square, 1, true)).toHaveLength(8)
  })

  it("catmullRom passes through every point", () => {
    const points: Path = [
      [0, 0],
      [5, 8],
      [10, 0],
      [15, 8],
    ]
    const curve = geometry.catmullRom(points, 10)
    expect(curve).toHaveLength(3 * 10 + 1)
    points.forEach((p, i) => {
      expect(curve[i * 10]![0]).toBeCloseTo(p[0], 9)
      expect(curve[i * 10]![1]).toBeCloseTo(p[1], 9)
    })
    const loop = geometry.catmullRom(square, 4, true)
    expect(loop.at(-1)).toEqual([0, 0])
  })

  it("resamples at even spacing along the path", () => {
    const points = geometry.resample(
      [
        [0, 0],
        [10, 0],
        [10, 5],
      ],
      2.5,
    )
    expect(points).toEqual([
      [0, 0],
      [2.5, 0],
      [5, 0],
      [7.5, 0],
      [10, 0],
      [10, 2.5],
      [10, 5],
    ])
  })
})
