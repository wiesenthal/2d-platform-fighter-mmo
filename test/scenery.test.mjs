import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Landscape } from '../public/world.js'
import { Scenery, FrameBudget } from '../public/scenery.js'
import { followCamera } from '../public/playback.js'

test('sustained render pressure reduces pixel load, isolated spikes and background pauses do not', () => {
  const budget = new FrameBudget()
  const frames = (n, delta, work) => {
    for (let i = 0; i < n; i++) budget.sample(delta, work)
  }
  frames(120, 42, 1)
  frames(1, 65, 33)
  frames(1, 9000, 30)
  frames(120, 16, 1)
  assert.equal(budget.scale, 1)
  frames(75, 29, 13)
  assert(budget.scale < 1)
  frames(300, 29, 13)
  assert.equal(budget.scale, 0.75)
  frames(60, 16, 1)
  assert.equal(budget.scale, 0.75)
  frames(1600, 16, 1)
  assert.equal(budget.scale, 1)
})
test('a runner at 600 m east stays at the same screen offset through dropped frames', () => {
  for (const origin of [0, 12000, -12000, 1200000]) {
    const speed = 430
    let last = origin,
      camera = last - speed / 10
    for (const ms of [17, 33, 8, 25, 67, 50, 17, 8, 16, 84, 16]) {
      const next = last + (speed * ms) / 1000
      camera = followCamera(camera, last, next, ms / 1000)
      assert(Math.abs(next - camera - speed / 10) < 1e-8)
      last = next
    }
    assert.equal(followCamera(camera, last, 0, 1.2), 0)
  }
})

test('the road crosses Cinder Keep without repainting cached terrain or drawing either outer route', (t) => {
  let allocated = 0
  const ctx = { setTransform() {}, clearRect() {} }
  globalThis.document = {
    createElement: () => {
      allocated++
      return { getContext: () => ctx }
    },
  }
  t.after(() => {
    delete globalThis.document
  })
  const cache = new Scenery(new Landscape(298174), [], 1)
  const painted = []
  function render(x, y = 0) {
    const pieces = []
    cache.draw(
      {
        drawImage(image, sx, sy, w, h, u, v) {
          assert(sx >= 0 && sy >= 0 && sx + w <= image.width && sy + h <= image.height)
          pieces.push([u, v, w, h])
        },
      },
      x,
      y,
      (_c, _regions, _land, _x, _platforms, _mini, bounds) => painted.push(bounds),
    )
    const area = pieces.reduce(
      (sum, [u, v, w, h]) =>
        sum +
        Math.max(0, Math.min(u + w, x + 720) - Math.max(u, x - 720)) *
          Math.max(0, Math.min(v + h, 810 - y) - Math.max(v, -y)),
      0,
    )
    assert.equal(area, 1440 * 810)
  }
  render(11339)
  const initial = painted.length
  for (const x of [11340, 11341, 11330, 11355, 11339]) render(x)
  assert.equal(painted.length, initial)
  for (let x = 10800; x <= 14700; x += 40) render(x)
  assert(painted.every((b) => b.top < 0 && b.bottom > 810))
  assert.equal(painted.length, new Set(painted.map((b) => b.column)).size)
  for (const sign of [1, -1]) {
    for (let x = 0; x < 31000; x += 240) render(x * sign, Math.round(800 * Math.sin(x / 1700)))
  }
  assert(allocated <= 8)
  assert(cache.tiles.size <= 8)
})
