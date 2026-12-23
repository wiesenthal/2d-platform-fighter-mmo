import { width, indexOf } from './world.js'

// Follow the three routes independently. The road fits in one row, and a
// climb spans at most two. Keep the last row/column for immediate reversals.
const height = 1080,
  horizon = -135,
  capacity = 8
const topBand = (y) => Math.max(-1, Math.min(1, Math.floor((y - horizon) / height)))
// Measure load over multiple frames. A single hit, asset load or tab switch
// should never change the resolution. Recover slowly to avoid oscillation.
export class FrameBudget {
  level = 0
  elapsed = 0
  late = 0
  clear = 0
  sample(delta, paint) {
    if (delta <= 0 || delta > 250) {
      this.clear = this.late = this.elapsed = 0
      return false
    }
    this.elapsed += delta
    if (delta > 22 && paint > 6) this.late += delta
    if (this.elapsed < 1800) return false
    const over = this.late / this.elapsed
    this.late = this.elapsed = 0
    this.clear = over < 0.04 ? this.clear + 1 : 0
    if (over > 0.2 && this.level < 2) this.level++
    else if (this.level && this.clear >= 6) this.level--
    else return false
    this.clear = 0
    return true
  }
  get scale() {
    return [1, 0.86, 0.75][this.level]
  }
}

export class Scenery {
  constructor(map, land, revision) {
    this.map = map
    this.land = land
    this.revision = revision
    this.tiles = new Map()
  }
  tile(column, row, paint) {
    const key = column * 3 + row
    let tile = this.tiles.get(key)
    if (tile) this.tiles.delete(key)
    else {
      if (this.tiles.size === capacity) {
        const oldest = this.tiles.keys().next().value
        tile = this.tiles.get(oldest)
        this.tiles.delete(oldest)
      } else {
        const image = document.createElement('canvas')
        image.width = width
        image.height = height
        tile = { image }
      }
      const x = column * width
      const top = horizon + row * height
      const left = x - width / 2
      const bg = tile.image.getContext('2d')
      bg.setTransform(1, 0, 0, 1, -left, -top)
      bg.clearRect(left, top, width, height)
      bg.imageSmoothingEnabled = false
      const regions = this.map.nearby(x)
      // Art can extend beyond its owning region. Clip neighbors to this tile.
      paint(
        bg,
        regions,
        this.land,
        x,
        regions.flatMap((s) => s.platforms),
        false,
        { column, top, bottom: top + height },
      )
      tile.x = left
      tile.y = top
    }
    this.tiles.set(key, tile)
    return tile
  }
  // Rasterize the next column before it first enters the visible margin.
  // Idle work uses the same eight slots and yields to input on busy frames.
  prepare(left, top, paint) {
    const dir = Math.sign(left - this.lastLeft)
    this.lastLeft = left
    if (!dir || this.queued || !globalThis.requestIdleCallback) return
    const edge = dir > 0 ? left + 1518 : left - 78
    const column = indexOf(edge + dir * 300)
    if (column === indexOf(edge)) return
    for (let row = topBand(top - 38); row <= topBand(top + 848); row++) {
      if (this.tiles.has(column * 3 + row)) continue
      this.queued = true
      requestIdleCallback((time) => {
        this.queued = false
        if (time.timeRemaining() < 3 || Math.abs(this.lastLeft - left) > 360) return
        this.tile(column, row, paint)
      })
      break
    }
  }
  draw(c, camera, scroll, paint) {
    const left = Math.round(camera) - 720,
      top = -Math.round(scroll)
    this.prepare(left, top, paint)
    // A margin keeps the cache warm in front of the camera and covers shake.
    for (let i = indexOf(left - 78); i <= indexOf(left + 1440 + 78); i++) {
      for (let j = topBand(top - 38); j <= topBand(top + 810 + 38); j++) {
        const { image, x, y } = this.tile(i, j, paint)
        const sx = Math.max(x, left - 18),
          sy = Math.max(y, top - 18)
        const w = Math.min(x + width, left + 1458) - sx,
          h = Math.min(y + height, top + 828) - sy
        if (w > 0 && h > 0) c.drawImage(image, sx - x, sy - y, w, h, sx, sy, w, h)
      }
    }
  }
}
