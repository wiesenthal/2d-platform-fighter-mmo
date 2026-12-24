import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys, roster } from '../public/world.js'
import { actionFrame, contact } from '../public/motion.js'
import { sideJoints } from '../public/fighter-art.js'
import { ownerState, readOwner } from '../public/movement.js'
import { Prediction } from '../public/playback.js'
import { preview } from '../preview.mjs'

function match(kind, distance = 132, face = 1) {
  const b = new Battle(298174)
  b.populate = () => {}
  const add = (id, k, x) => b.add(id, { ...newProfile('Player' + id), fighter: k, position: x }, () => {})
  const a = add(1, kind, 0),
    t = add(2, 0, distance * face)
  const advance = (n) => {
    while (n--) b.tick()
  }
  const side = keys.special | (face === 1 ? keys.right : keys.left)
  const tap = () => {
    b.input(a, side)
    advance(1)
    b.input(a, 0)
  }
  return { a, t, b, add, advance, tap, side }
}
test('every side special has a distinct contact pattern and joint track and can hit in either direction', () => {
  assert.equal(new Set(roster.map((f) => f.kit.side.pattern)).size, 8)
  const tracks = new Set()
  for (const [id, spec] of roster.entries()) {
    tracks.add(JSON.stringify(Array.from({ length: 17 }, (_, i) => sideJoints(id, i))))
    const view = preview(id, 'side', true)
    assert(view.at(-1)[2][7] > 0, spec.name + ' in viewer')
    for (const face of [-1, 1]) {
      const { a, t, advance, tap } = match(id, 125, face)
      tap()
      advance(72)
      assert(t.damage > 0, spec.name + ' facing ' + face)
      assert(!t.carried && !a.attack, spec.name + ' released')
    }
  }
  assert.equal(tracks.size, 8)
})
test('the blade is safe in windup, a tap misses at range and holding reaches the same rival', () => {
  const short = match(1, 330)
  short.tap()
  short.advance(44)
  assert.equal(short.t.damage, 0)
  const { a, t, b, advance, side } = match(1, 330)
  b.input(a, side)
  advance(28)
  assert.equal(t.damage, 0)
  assert(!actionFrame(a).strokes.length)
  assert.equal(a.x, 0)
  const sim = new Prediction(b.map)
  sim.buildings = []
  const replay = readOwner(
    { key: 1, kind: 1, face: 1, ground: 0, attack: { move: 'side', charging: true } },
    ownerState(a),
  )
  sim.input(replay, 0)
  b.input(a, 0)
  for (let i = 0; i < 16; i++) {
    const before = { ...t }
    sim.update(replay)
    b.tick()
    assert.equal(replay.x, a.x)
    if (t.damage) {
      const sample = actionFrame(a)
      assert(sample.live && contact(sample.strokes, a.x, a.y, 1, before))
      break
    }
  }
  assert(t.damage > 22)
})
test('a throw takes a single opponent up and over the shell, then launches them behind', () => {
  const { a, t, add, tap, advance } = match(2)
  const other = add(3, 4, 90)
  tap()
  advance(11)
  assert(t.carried && t.y < a.y - 100 && !other.carried)
  assert.equal(t.damage, 0)
  advance(10)
  assert(t.carried && !t.damage && a.ground < 0)
  advance(13)
  assert(t.x < a.x && t.vx < 0 && !t.carried)
  assert.equal(t.damage, 21)
  assert.equal(other.damage, 0)
})
test('parries and third-party interrupts stop a throw without a ghost hit', () => {
  const parry = match(2)
  parry.b.input(parry.t, keys.down | keys.dash)
  parry.tap()
  parry.advance(10)
  assert(parry.a.stun > 0 && !parry.t.carried && parry.t.damage === 0)
  for (const which of ['owner', 'target', 'depart']) {
    const { b, a, t, tap, advance, add } = match(2)
    const p = add(3, 4, 310)
    tap()
    advance(8)
    assert(t.carried)
    if (which === 'depart') b.remove(a.id)
    else b.hit(p, which === 'owner' ? a : t, 'attack', -1)
    const damage = t.damage
    advance(35)
    assert(!t.carried)
    assert.equal(t.damage, damage)
    assert.equal(a.profile.damage, 0)
  }
})
test('a silk kick earns an aerial cancel only on hit, including the recovery reset', () => {
  for (const face of [-1, 1])
    for (const dist of [120, 310, 450]) {
      const { a, t, tap, advance, b } = match(3, dist, face)
      a.riseCd = 1
      tap()
      for (let i = 0; !t.damage && i < 16; i++) advance(1)
      if (dist !== 450) {
        assert(t.damage === 10 && a.vy < 0 && !a.riseCd)
        assert(a.freeze && a.attack.move === 'side')
        assert(actionFrame(a).live)
        b.input(a, keys.attack)
        advance(1)
        b.input(a, 0)
        advance(5)
        assert.equal(a.attack?.move, 'aerial')
        advance(9)
        assert(t.damage > 10)
      } else assert(!t.damage && a.ground === 0 && a.riseCd > 0 && a.lock)
    }
})
test('the crusher telegraphs, braces, then spikes a suspended opponent while standing still', () => {
  const { a, t, advance, tap } = match(5)
  tap()
  advance(6)
  assert(!a.inv && !t.damage)
  advance(7)
  assert(a.inv > 0 && a.x === 0 && !t.damage)
  t.ground = -1
  t.y = 540
  t.vy = -300
  advance(8)
  assert(t.damage === 26 && t.vy > 900 && a.x === 0)
  advance(3)
  assert.equal(t.ground, 0)
})

test('parrying Sun Wheel sends both hits back without refunding an unrelated cooldown', () => {
  const { a, t, tap, advance, b } = match(0, 220)
  t.sideCd = 2
  tap()
  advance(11)
  b.input(t, keys.down | keys.dash)
  advance(1)
  b.input(t, 0)
  advance(7)
  assert.equal(b.shots[0].owner, t.id)
  advance(51)
  assert.equal(t.damage, 0)
  assert.equal(a.damage, 22)
  assert.equal(b.shots.length, 0)
  assert(t.sideCd > 0.8)
})
