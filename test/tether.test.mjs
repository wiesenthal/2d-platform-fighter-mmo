import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys, tetherLength, tetherSeconds } from '../public/world.js'
import { ownerState, readOwner } from '../public/movement.js'
import { Prediction } from '../public/playback.js'

function launch({ damage = 110, kind = 0, offset = 0, elevation = 580, move = 'power', charge = 0.28 } = {}) {
  const b = new Battle(298174)
  b.populate = () => {}
  b.floor = () => [[-9e6, 9e6, elevation, 0]]
  const [a, t] = [0, 90].map((x, i) =>
    b.add(
      i + 1,
      { ...newProfile('test' + i), fighter: i ? kind : 1, position: x + offset, elevation },
      () => {},
    ),
  )
  t.damage = damage
  b.hit(a, t, move, 1, charge)
  function finish(mask = 0, at = 19) {
    for (let i = 0; i < 90 && !t.dead; i++) {
      if (i === at) b.input(t, mask)
      b.tick()
    }
    return !!t.dead
  }
  return { b, a, t, finish }
}
test('a jab can leave a fighter alive at 200% and a charged swing can KO below 105%', () => {
  const tap = launch({ damage: 200, move: 'attack', charge: 0 })
  assert(tap.t.damage > 200)
  assert(!tap.finish())
  const swing = launch({ damage: 25, charge: 1 })
  assert(swing.t.damage < 105)
  assert(swing.finish())
})
test('mass and directional steering both affect survival from the same launch', () => {
  assert(!launch({ damage: 40, kind: 0 }).finish())
  assert(launch({ damage: 40, kind: 3 }).finish())
  assert(launch({ damage: 60 }).finish())
  assert(!launch({ damage: 60 }).finish(keys.left))
})
test('the break point follows contact at any world coordinate or elevation', () => {
  for (const [offset, elevation] of [
    [0, 580],
    [12120, -155],
    [-63105, 1050],
  ]) {
    const { b, t, finish } = launch({ offset, elevation })
    const [x, y, ms] = b.snapshot().frames.find((row) => row[0] === t.id)[28]
    assert.deepEqual([x, y, ms], [offset + 90, elevation, tetherSeconds * 1000])
    assert(finish())
    assert(Math.hypot(t.x - x, t.y - y) >= tetherLength)
    assert(b.events.some((e) => e[0] === 'ko'))
  }
})
test('catch spends dodge and cancels the same launch that normally gets a KO', () => {
  const { b, t, finish } = launch()
  assert(!finish(keys.dash))
  assert(t.dashCd > 0 && !t.launchTime)
  assert.equal(b.events.filter((e) => e[0] === 'save').length, 1)
  const spent = launch()
  spent.t.dashCd = 1
  assert(spent.finish(keys.dash))
  assert(!launch().finish(keys.up | keys.special))
})
test('landing on a platform inside the line absorbs the launch', () => {
  const { b, t } = launch()
  t.vx = 1730
  t.vy = 520
  b.floor = () => [
    [-9e6, 9e6, 950, 0],
    [240, 540, 665, 2],
  ]
  for (let i = 0; i < 16; i++) b.tick()
  assert(!t.launchTime && !t.dead)
  assert.equal(t.ground, 2)
})
test('a mid-flight packet predicts the same catch and return without drift', () => {
  const { b, t } = launch()
  const sim = new Prediction(b.map)
  sim.buildings = []
  sim.floor = b.floor
  for (let i = 0; i < 15; i++) b.tick()
  const copy = readOwner(
    { key: t.id, kind: t.kind, face: t.face, ground: t.ground },
    JSON.parse(JSON.stringify(ownerState(t))),
  )
  for (let tick = 15; tick < 32; tick++) {
    if (tick === 19) {
      sim.input(copy, keys.dash)
      b.input(t, keys.dash)
    }
    sim.time = b.time
    sim.update(copy)
    b.tick()
    for (const k of ['launchTime', 'x', 'y', 'vx', 'vy', 'dashCd'])
      assert.equal(copy[k], t[k], k + ' at tick ' + tick)
  }
  assert(t.dashCd && !t.launchTime)
})
