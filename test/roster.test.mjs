import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { roster, keys as k } from '../public/world.js'
import { poses } from '../public/poses.js'

function pair(kind, range = 85, target = 0) {
  const battle = new Battle(298174)
  battle.populate = () => {}
  const make = (id, fighter, position) =>
    battle.add(id, { ...newProfile('Tester' + id), fighter, position, uid: String(id) }, () => {})
  const a = make(1, kind, 0),
    b = make(2, target, range)
  const run = (mask, n) => {
    battle.input(a, mask)
    for (let i = 0; i < n; i++) battle.tick()
  }
  return { battle, a, b, run }
}

test('the picker has 36 fighters with distinct signatures, and each new atlas has four poses per fighter', () => {
  assert.equal(roster.length, 36)
  for (const key of ['name', 'move', 'detail'])
    assert.equal(new Set(roster.map((f) => f[key])).size, roster.length)
  assert.equal(
    new Set(roster.slice(4).map((f) => JSON.stringify({ ...f.kit.special, name: null, detail: null }))).size,
    roster.length - 4,
  )
  assert.equal(poses.flat().length, roster.length - 4)
  for (const rows of poses)
    for (const row of rows) {
      assert.equal(row.length, 4)
      for (const [x, y, w, h] of row)
        assert(x >= 0 && y >= 0 && w >= 160 && h >= 140 && x + w <= 1254 && y + h <= 1254)
    }
})
for (const [label, mask] of Object.entries({
  neutral: k.special,
  side: k.right | k.special,
  low: k.down | k.special,
  ground: k.attack,
  sweep: k.attack | k.down,
  air: k.attack,
  heavy: k.power,
  rise: k.rise,
})) {
  test('all 36 fighters hit and recover with ' + label, () => {
    const misses = []
    for (const [kind, spec] of roster.entries()) {
      const { a, b, battle, run } = pair(kind, label === 'rise' ? 42 : 85)
      if (label === 'air') {
        a.ground = -1
        a.y -= 30
      }
      run(mask, label === 'heavy' ? 32 : 1)
      run(0, 90)
      if (!b.damage || !a.profile.damage) misses.push(spec.name)
      for (const f of [a, b])
        for (const field of ['vx', 'vy', 'x', 'y', 'damage', 'lock', 'specialCd', 'riseCd'])
          assert(Number.isFinite(f[field]), spec.name + ' ' + field)
      assert.equal(a.attack, null, spec.name)
      run(0, 160)
      assert.equal(battle.shots.length, 0)
      assert.equal(a.lock, 0)
      assert.equal(a.specialCd, 0)
    }
    assert.deepEqual(misses, [])
  })
}
test('a reflected cannon shot can damage the original shooter and hit healing costs actual contact', () => {
  const { a, b, run, battle } = pair(17, 96, 20)
  battle.input(b, k.down | k.dash)
  run(k.special, 19)
  assert.equal(b.damage, 0)
  assert(a.damage > 0)
  const reaper = pair(14, 260)
  reaper.a.damage = 54
  reaper.run(k.special, 10)
  assert.equal(reaper.a.damage, 54)
  reaper.run(0, 30)
  assert(reaper.a.damage < 54 && reaper.b.damage > 0)
})
test('teleport, rising charge, frost, and grappling tongue have different movement effects', () => {
  const blink = pair(7, 202)
  blink.run(k.special, 8)
  assert(blink.a.x > blink.b.x && blink.b.damage > 0)
  const rush = pair(22, 210)
  rush.run(k.special, 13)
  assert(rush.a.inv > 0 && rush.a.vy < 0)
  const slow = pair(23, 300)
  slow.run(k.special, 22)
  assert(slow.b.slow > 1)
  const jump = pair(20, 285)
  jump.run(k.special, 20)
  assert(jump.a.vx > 1000 && jump.b.damage > 0)
})
