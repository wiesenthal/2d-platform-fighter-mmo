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

test('the picker has exactly eight fighters with distinct signatures and the resident art is intact', () => {
  assert.deepEqual(
    roster.map((f) => f.name),
    ['King Lizard', 'Mike', 'Turtle Lord', 'Sexa', 'Archera', 'Troll', 'Robutt', 'Captain Man'],
  )
  for (const key of ['name', 'move', 'detail'])
    assert.equal(new Set(roster.map((f) => f[key])).size, roster.length)
  assert.equal(
    new Set(roster.map((f) => JSON.stringify({ ...f.kit.special, name: null, detail: null }))).size,
    roster.length,
  )
  assert.equal(poses.flat().length, 32)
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
  test('all eight fighters hit and recover with ' + label, () => {
    const misses = []
    for (const [kind, spec] of roster.entries()) {
      const { a, b, battle, run } = pair(kind, label === 'rise' ? 42 : 85)
      if (label === 'air') {
        a.ground = -1
        a.y -= 30
      }
      if (label === 'low' && spec.kit.low.guard === 'reply') battle.input(b, k.left | k.attack, false)
      run(mask, label === 'heavy' ? 32 : 1)
      battle.input(b, 0)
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
test('a reflected seed hurts its original owner and drones only deal damage on contact', () => {
  const { a, b, run, battle } = pair(0, 96, 4)
  battle.input(b, k.down | k.dash)
  run(k.special, 19)
  assert.equal(b.damage, 0)
  assert(a.damage > 0)
  const drones = pair(6, 260)
  drones.run(k.special, 10)
  assert.equal(drones.b.damage, 0)
  assert.equal(drones.battle.shots.length, 2)
  drones.run(0, 30)
  assert(drones.b.damage > 0)
})
test('a rush, returning disc, slowing arrow and spear step change spacing in live combat', () => {
  const run = pair(7, 202)
  run.run(k.right | k.special, 6)
  assert(run.a.x < 30 && !run.b.damage)
  run.run(0, 6)
  assert(run.a.x > 30 && run.a.x < run.b.x && run.b.damage === 13 && run.a.vy < 0)
  const wheel = pair(0, 160)
  wheel.run(k.right | k.special, 1)
  wheel.run(0, 15)
  assert(wheel.a.x < 10 && wheel.b.damage === 9)
  wheel.run(0, 44)
  assert(wheel.b.damage === 22 && wheel.battle.shots.length === 0)
  assert.equal(wheel.a.sideCd, 0)
  const slow = pair(4, 300)
  slow.run(k.special, 1)
  slow.run(0, 21)
  assert(slow.b.slow > 1)
  const step = pair(4, 285)
  step.run(k.right | k.special, 20)
  assert(step.a.x > 85 && step.b.damage > 0 && !step.battle.shots.length)
})
