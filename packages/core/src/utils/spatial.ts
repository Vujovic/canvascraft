import type { Box } from "./geometry"
import type { Vec2 } from "./vec2"

/** The result of `createSpatialHash()`: a grid of buckets for finding items near a position. */
export interface SpatialHash<T> {
  /**
   * Adds an item at a position. The position is copied, so after an item moves,
   * `clear()` and insert everything again.
   *
   * @example
   * for (const particle of particles) hash.insert(particle.position, particle)
   */
  insert(position: Vec2, item: T): void
  /**
   * Returns the items within `radius` of `center`, edge included, in no particular order.
   *
   * @example
   * const close = hash.query(particle.position, 30)
   */
  query(center: Vec2, radius: number): T[]
  /**
   * Returns the items inside a box, edges included, in no particular order.
   *
   * @example
   * const visible = hash.queryBox([[0, 0], [width, height]])
   */
  queryBox(box: Box): T[]
  /**
   * Removes every item. Call it at the start of a frame before inserting moving items again.
   *
   * @example
   * hash.clear()
   */
  clear(): void
  /** How many items the hash holds. */
  readonly size: number
}

interface Entry<T> {
  x: number
  y: number
  item: T
}

/**
 * Creates a spatial hash: it sorts items into square cells so a lookup only checks the cells
 * near the position instead of every item. Pick a cell size close to the radius you query with.
 * It's simplest and fastest when every query uses about the same radius, like particles or flocking.
 * For very uneven density or nearest-item lookups, use `createQuadtree()`.
 *
 * @example
 * const hash = createSpatialHash<Point>(20)
 * for (const p of points) hash.insert(p, p)
 * for (const p of points) {
 *   for (const q of hash.query(p, 20)) {
 *     context.beginPath()
 *     context.moveTo(...p)
 *     context.lineTo(...q)
 *     context.stroke()
 *   }
 * }
 */
export function createSpatialHash<T>(cellSize: number): SpatialHash<T> {
  if (!(cellSize > 0) || !Number.isFinite(cellSize)) {
    throw new RangeError(`createSpatialHash: cellSize must be a positive number, got ${cellSize}`)
  }

  const cells = new Map<string, Entry<T>[]>()
  let size = 0

  const cellOf = (value: number) => Math.floor(value / cellSize)

  function collect(minX: number, minY: number, maxX: number, maxY: number, keep: (entry: Entry<T>) => boolean) {
    const found: T[] = []
    if (size === 0 || minX > maxX || minY > maxY) return found
    const [fromX, toX, fromY, toY] = [cellOf(minX), cellOf(maxX), cellOf(minY), cellOf(maxY)]
    if ((toX - fromX + 1) * (toY - fromY + 1) > cells.size) {
      for (const entries of cells.values()) for (const entry of entries) if (keep(entry)) found.push(entry.item)
      return found
    }
    for (let cx = fromX; cx <= toX; cx++) {
      for (let cy = fromY; cy <= toY; cy++) {
        const entries = cells.get(`${cx},${cy}`)
        if (!entries) continue
        for (const entry of entries) if (keep(entry)) found.push(entry.item)
      }
    }
    return found
  }

  return {
    insert([x, y], item) {
      const key = `${cellOf(x)},${cellOf(y)}`
      const entries = cells.get(key)
      if (entries) entries.push({ x, y, item })
      else cells.set(key, [{ x, y, item }])
      size++
    },
    query([x, y], radius) {
      const limit = radius * radius
      return collect(
        x - radius,
        y - radius,
        x + radius,
        y + radius,
        (entry) => (entry.x - x) ** 2 + (entry.y - y) ** 2 <= limit,
      )
    },
    queryBox([[minX, minY], [maxX, maxY]]) {
      return collect(
        minX,
        minY,
        maxX,
        maxY,
        (entry) => entry.x >= minX && entry.x <= maxX && entry.y >= minY && entry.y <= maxY,
      )
    },
    clear() {
      cells.clear()
      size = 0
    },
    get size() {
      return size
    },
  }
}

/** The result of `createQuadtree()`: a tree of boxes that splits wherever items crowd together. */
export interface Quadtree<T> {
  /**
   * Adds an item at a position and returns `true`. A position outside the tree's box is skipped
   * and returns `false`. The position is copied, so after an item moves, `clear()` and insert everything again.
   *
   * @example
   * for (const p of points) tree.insert(p, p)
   */
  insert(position: Vec2, item: T): boolean
  /**
   * Returns the items within `radius` of `center`, edge included, in no particular order.
   *
   * @example
   * const close = tree.query(pointer, 40)
   */
  query(center: Vec2, radius: number): T[]
  /**
   * Returns the items inside a box, edges included, in no particular order.
   *
   * @example
   * const topLeft = tree.queryBox([[0, 0], [width / 2, height / 2]])
   */
  queryBox(box: Box): T[]
  /**
   * Returns the item closest to a position, or `undefined` when the tree is empty or nothing
   * is within `maxDistance`. An item at the position itself counts, so a point finds itself:
   * look it up before inserting, or use `query()` to find several.
   *
   * @example
   * const closest = tree.nearest(pointer, 100)
   */
  nearest(position: Vec2, maxDistance?: number): T | undefined
  /**
   * Removes every item and keeps the box.
   *
   * @example
   * tree.clear()
   */
  clear(): void
  /** How many items the tree holds. */
  readonly size: number
}

interface QuadNode<T> {
  minX: number
  minY: number
  maxX: number
  maxY: number
  depth: number
  entries: Entry<T>[]
  children: QuadNode<T>[] | undefined
}

const nodeCapacity = 8
const maxDepth = 24

function createNode<T>(minX: number, minY: number, maxX: number, maxY: number, depth: number): QuadNode<T> {
  return { minX, minY, maxX, maxY, depth, entries: [], children: undefined }
}

function childFor<T>(node: QuadNode<T>, x: number, y: number): QuadNode<T> {
  const right = x >= (node.minX + node.maxX) / 2 ? 1 : 0
  const bottom = y >= (node.minY + node.maxY) / 2 ? 2 : 0
  return node.children![right + bottom]!
}

function addEntry<T>(root: QuadNode<T>, entry: Entry<T>) {
  let node = root
  while (node.children) node = childFor(node, entry.x, entry.y)
  node.entries.push(entry)
  if (node.entries.length <= nodeCapacity || node.depth >= maxDepth) return

  const { minX, minY, maxX, maxY, depth } = node
  const midX = (minX + maxX) / 2
  const midY = (minY + maxY) / 2
  node.children = [
    createNode(minX, minY, midX, midY, depth + 1),
    createNode(midX, minY, maxX, midY, depth + 1),
    createNode(minX, midY, midX, maxY, depth + 1),
    createNode(midX, midY, maxX, maxY, depth + 1),
  ]
  const entries = node.entries
  node.entries = []
  for (const moved of entries) addEntry(node, moved)
}

function collectNodes<T>(
  node: QuadNode<T>,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  keep: (entry: Entry<T>) => boolean,
  found: T[],
) {
  if (node.minX > maxX || node.maxX < minX || node.minY > maxY || node.maxY < minY) return
  for (const entry of node.entries) if (keep(entry)) found.push(entry.item)
  if (node.children) for (const child of node.children) collectNodes(child, minX, minY, maxX, maxY, keep, found)
}

function boxDistanceSquared<T>(node: QuadNode<T>, x: number, y: number) {
  const dx = Math.max(node.minX - x, 0, x - node.maxX)
  const dy = Math.max(node.minY - y, 0, y - node.maxY)
  return dx * dx + dy * dy
}

function searchNearest<T>(node: QuadNode<T>, x: number, y: number, best: { item: T | undefined; distance: number }) {
  if (boxDistanceSquared(node, x, y) > best.distance) return
  for (const entry of node.entries) {
    const distance = (entry.x - x) ** 2 + (entry.y - y) ** 2
    if (distance <= best.distance) {
      best.item = entry.item
      best.distance = distance
    }
  }
  if (!node.children) return
  const first = childFor(node, x, y)
  searchNearest(first, x, y, best)
  for (const child of node.children) if (child !== first) searchNearest(child, x, y, best)
}

/**
 * Creates a quadtree over a box. Each box holds a few items and splits into four smaller boxes
 * when it fills up, so crowded areas get fine boxes and empty areas stay coarse.
 * That makes it a good fit for uneven density, like clustered points or a mix of tiny and huge search radii.
 * When every query uses about the same radius, `createSpatialHash()` is simpler and a little faster.
 *
 * @example
 * const tree = createQuadtree<Point>([[0, 0], [width, height]])
 * for (const p of points) tree.insert(p, p)
 * for (const p of tree.query(pointer, 60)) {
 *   context.beginPath()
 *   context.arc(p[0], p[1], 4, 0, Math.PI * 2)
 *   context.fill()
 * }
 */
export function createQuadtree<T>(box: Box): Quadtree<T> {
  const [[minX, minY], [maxX, maxY]] = box
  if (![minX, minY, maxX, maxY].every(Number.isFinite) || minX > maxX || minY > maxY) {
    throw new RangeError(`createQuadtree: box must be finite with min <= max, got ${JSON.stringify(box)}`)
  }

  let root = createNode<T>(minX, minY, maxX, maxY, 0)
  let size = 0

  function collect(fromX: number, fromY: number, toX: number, toY: number, keep: (entry: Entry<T>) => boolean) {
    const found: T[] = []
    if (size > 0 && fromX <= toX && fromY <= toY) collectNodes(root, fromX, fromY, toX, toY, keep, found)
    return found
  }

  return {
    insert([x, y], item) {
      if (!(x >= minX && x <= maxX && y >= minY && y <= maxY)) return false
      addEntry(root, { x, y, item })
      size++
      return true
    },
    query([x, y], radius) {
      const limit = radius * radius
      return collect(
        x - radius,
        y - radius,
        x + radius,
        y + radius,
        (entry) => (entry.x - x) ** 2 + (entry.y - y) ** 2 <= limit,
      )
    },
    queryBox([[fromX, fromY], [toX, toY]]) {
      return collect(
        fromX,
        fromY,
        toX,
        toY,
        (entry) => entry.x >= fromX && entry.x <= toX && entry.y >= fromY && entry.y <= toY,
      )
    },
    nearest([x, y], maxDistance = Infinity) {
      if (size === 0 || !(maxDistance >= 0)) return undefined
      const best = { item: undefined as T | undefined, distance: maxDistance * maxDistance }
      searchNearest(root, x, y, best)
      return best.item
    },
    clear() {
      root = createNode(minX, minY, maxX, maxY, 0)
      size = 0
    },
    get size() {
      return size
    },
  }
}
