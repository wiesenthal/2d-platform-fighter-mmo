import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Battle, newProfile } from '../battle.mjs'
import { Landscape, keys as k, roster, ladderAt } from '../public/world.js'
import { ownerState, readOwner, stateOf } from '../public/movement.js'
import { Prediction } from '../public/playback.js'
import { gather } from '../economy.mjs'

function setup(kind = 0, i = 0, seed = 1742) {
  const b = new Battle(seed)
  b.populate = () => {}
  const area = b.map.get(i)
  const rail = area.ladders[0]
  const p = { ...newProfile('Orbit'), fighter: kind, position: rail.x }
  const f = b.add(1, p, () => {})
  const run = (mask, n = 1) => {
    b.input(f, mask)
    for (let j = 0; j < n; j++) b.tick()
  }
  return { b, f, p, area, rail, run }
}

test('every ladder terminates on a foothold and both outer routes continue into the next chunk', () => {
  for (const seed of [1, 298174, 0xfffffff, 8275]) {
    const map = new Landscape(seed)
    for (let i = -126; i <= 126; i++) {
      const a = map.get(i)
      const next = map.get(i + 1)
      const solid = (x, y) => a.platforms.some(([l, r, h]) => x >= l && x <= r && y === h)
      for (const rail of a.ladders) {
        assert(rail.bottom > rail.top)
        for (const y of [rail.top, rail.bottom]) assert(solid(rail.x, y))
        assert.equal(ladderAt(a, rail.x, rail.top, 1), rail)
        assert.equal(ladderAt(a, rail.x, rail.bottom, -1), rail)
      }
      for (const n of a.nodes) assert(solid(n.x, n.y), JSON.stringify(n))
      for (const route of ['upper', 'lower']) {
        const gap = next[route][0] - a[route][1]
        assert(gap > 0 && gap <= 200)
        assert(Math.abs(a[route][2] - next[route][2]) <= 110)
      }
    }
  }
})

test('every fighter can climb through a full column, stop at street level and save the current floor', () => {
  for (let i = 0; i < roster.length; i++) {
    const { b, p, f, rail, area, run } = setup(i, i - 18)
    run(k.up, 200)
    assert.equal(f.y, rail.top)
    assert.equal(f.ground, 2)
    assert.equal(p.elevation, rail.top)
    run(k.down, 320)
    assert.equal(f.y, rail.bottom)
    assert.equal(f.ground, 3)
    assert.equal(p.elevation, rail.bottom)
    assert.equal(f.dead, 0)
    const second = b.add(2, JSON.parse(JSON.stringify(p)), () => {})
    assert.equal(second.y, rail.bottom)
    b.remove(2)
    b.input(f, k.up)
    for (let j = 0; j < 240 && !f.climbPause; j++) b.tick()
    run(0, 3)
    assert.equal(f.y, area.y)
    assert.equal(f.ground, 0)
    assert.equal(p.falls, 0)
  }
})

test('every fighter can jump the full eastward gap on both outer routes', () => {
  for (const kind of roster.keys())
    for (const seed of [1742, 294, 867, 20805])
      for (const route of ['upper', 'lower']) {
        const { b, f, area, run } = setup(kind, kind - 18, seed)
        const ledge = area[route]
        Object.assign(f, { x: ledge[1] - 90, y: ledge[2], path: ledge, ground: ledge[3] })
        b.input(f, k.right)
        for (let j = 0; j < 30 && f.x < ledge[1] - 22; j++) b.tick()
        run(k.right | k.jump)
        for (let j = 0; j < 90 && f.ground < 0; j++) b.tick()
        const next = b.map.get(area.i + 1)
        assert(
          next.platforms.includes(f.path) && f.ground >= 0 && f.y <= next[route][2],
          roster[kind].name +
            ' ' +
            route +
            ' ' +
            seed +
            ' ' +
            JSON.stringify([ledge, next[route], f.path, f.x, f.y, f.ground]),
        )
      }
})

test('hanging, dismounts and mid-climb direction changes agree with the client prediction', () => {
  const { b, f, run } = setup()
  run(k.up, 34)
  assert.equal(stateOf(f), 'climb')
  const pos = f.y
  run(0, 7)
  assert.equal(f.y, pos)
  const local = new Prediction(b.map)
  local.buildings = []
  const copy = readOwner(
    { key: f.id, kind: f.kind, ground: f.ground, face: f.face },
    JSON.parse(JSON.stringify(ownerState(f))),
  )
  for (const [mask, count] of [
    [k.down, 35],
    [k.up, 29],
    [0, 4],
    [k.jump | k.right, 10],
  ]) {
    local.input(copy, mask)
    b.input(f, mask)
    for (let j = 0; j < count; j++) {
      local.time = b.time
      local.update(copy)
      b.tick()
      assert.equal(copy.y, f.y)
      assert.equal(copy.x, f.x)
      assert.equal(stateOf(copy), stateOf(f))
    }
  }
  assert(!f.climbing)
  assert(f.vy < 0 && f.vx > 0)
})

test('directional specials take priority and a hit knocks a climber free', () => {
  const { b, f, run, rail } = setup()
  run(k.up, 7)
  run(k.up | k.special)
  assert.equal(f.attack.move, 'rise')
  assert(!f.climbing)
  run(0, 80)
  const rival = b.add(2, { ...newProfile('Rival'), position: rail.x }, () => {})
  b.input(rival, k.down)
  run(0, 33)
  assert(rival.climbing)
  b.hit(f, rival, 'attack', 1)
  assert(!rival.climbing)
  assert.equal(stateOf(rival), 'hurt')
  assert(rival.vx > 0)
})

test('tower loot requires both horizontal and vertical proximity, and down+jump drops through it', () => {
  const { b, f, p, area, run } = setup()
  const rail = area.ladders[1]
  const chest = area.nodes.find((n) => n.y === rail.top && n.type === 'chest')
  Object.assign(f, { x: rail.x, y: area.y })
  assert.match(gather(b, f, chest.id), /closer/)
  Object.assign(f, { y: rail.bottom, ground: 2, path: area.upper })
  run(k.up, 70)
  assert.equal(f.y, rail.top)
  assert.match(gather(b, f, chest.id), /gold/)
  assert(p.coins > 0)
  run(k.down | k.jump)
  run(0, 40)
  assert.equal(f.y, rail.bottom)
  assert.equal(f.ground, 2)
})
