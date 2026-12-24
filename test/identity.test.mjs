import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { preview } from '../preview.mjs'
import { roster, keys } from '../public/world.js'
import { actionFrame } from '../public/motion.js'
import { Prediction } from '../public/playback.js'
import { ownerState, readOwner } from '../public/movement.js'

function solo(kind, face = 1) {
  const b = new Battle(298174)
  b.populate = () => {}
  const f = b.add(1, { ...newProfile('Tester'), fighter: kind, position: 0 }, () => {})
  f.face = face
  const step = (mask, n = 1) => {
    b.input(f, mask)
    while (n--) b.tick()
  }
  return { b, f, step }
}

test('all eight weapon silhouettes differ even after removing reach, size, color, pose and timing', () => {
  for (const move of [
    'jab1',
    'jab2',
    'jab3',
    'tilt',
    'upTilt',
    'sweep',
    'dashAttack',
    'backAir',
    'forwardAir',
    'aerial',
    'upAir',
    'dive',
    'power',
    'upPower',
    'downPower',
    'rise',
  ]) {
    const fingerprints = new Set()
    for (const [kind, spec] of roster.entries()) {
      if (move === 'jab3' && spec.discipline.beats.length < 3) continue
      // Sample with a common contact schedule and normalize each pose to its bounding box.
      const frames = [1, 5, 10].map((t) => {
        const f = { kind, skin: -1 }
        const s = actionFrame(f, { move, age: t / 60, delay: 1 / 60, duration: 11 / 60, charge: 0.4 })
        const points = s.strokes.flatMap(([a, b, c, d]) => [
          [a, b],
          [c, d],
        ])
        if (!points.length) return []
        const xs = points.map((p) => p[0]),
          ys = points.map((p) => p[1])
        const left = Math.min(...xs),
          top = Math.min(...ys)
        const w = Math.max(...xs) - left,
          h = Math.max(...ys) - top
        return points.map(([x, y]) => [
          Math.round((16 * (x - left)) / (w || 1)),
          Math.round((16 * (y - top)) / (h || 1)),
        ])
      })
      const key = JSON.stringify(frames)
      assert(!fingerprints.has(key), move + ' repeats another fighter for ' + spec.name)
      fingerprints.add(key)
    }
  }
})

test('each dash takes a different route, and the same opponent can take every normal in the move viewer', () => {
  const routes = new Set()
  for (const [kind, f] of roster.entries()) {
    const path = preview(kind, 'dashAttack').map(([s]) => s.slice(3, 5))
    assert(!routes.has(JSON.stringify(path)), f.name)
    routes.add(JSON.stringify(path))
    for (const move of [
      'attack',
      'tilt',
      'upTilt',
      'sweep',
      'dashAttack',
      'aerial',
      'upAir',
      'forwardAir',
      'backAir',
      'dive',
      'rise',
      'upPower',
      'downPower',
      'power',
      'follow',
    ]) {
      const rows = preview(kind, move, true)
      assert(rows.at(-1)[2][7] > 0, f.name + ' ' + move)
      if (move === 'follow')
        assert(
          rows.some(([s]) => s[6] === 'follow'),
          f.name,
        )
      if (move === 'attack') {
        assert.equal(new Set(rows.map(([, , rival]) => rival[7])).size, f.discipline.beats.length + 1, f.name)
      }
    }
  }
})

test('all double specials produce distinct motion or projectiles with names and IDs stripped out', () => {
  const signatures = new Set()
  for (const [kind, spec] of roster.entries()) {
    const rows = preview(kind, 'follow')
    const offset = rows.findIndex(([s]) => s[6] === 'follow')
    assert(offset > 0 && rows[offset - 2][0][27] > 0, spec.name)
    const behavior = rows
      .slice(offset, offset + 21)
      .map(([s, shots]) => [s[3], s[4], ...shots.map((q) => [...q.slice(2, 5), q[7], q[8], q[10], q[11]])])
    assert(!signatures.has(JSON.stringify(behavior)), spec.name)
    signatures.add(JSON.stringify(behavior))
    assert(JSON.stringify(rows).length < 61000)
  }
})

test('tap twice during startup, hold, expired follow and directional B are distinct inputs', () => {
  for (const [k, spec] of roster.entries()) {
    const { b, f, step } = solo(k)
    step(keys.special)
    step(0)
    step(keys.special, 38)
    const moves = b.events.filter((e) => e[0] === 'swing').map((e) => e[2])
    assert.deepEqual(moves, ['special', 'follow'], spec.name)
    assert.equal(f.followTime, 0)
  }
  for (const [key, expected] of [
    [keys.left, 'side'],
    [keys.down, 'low'],
    [keys.up, 'rise'],
    [0, 'special'],
  ]) {
    const { b, step } = solo(0)
    step(keys.special, 25)
    step(0, key ? 1 : 73)
    step(key | keys.special, 16)
    assert.deepEqual(
      b.events.filter((e) => e[0] === 'swing').map((e) => e[2]),
      ['special', expected],
    )
  }
})

test('a relay reversal respects facing and prediction from a mid-sprint snapshot', () => {
  for (const face of [-1, 1]) {
    const { b, f, step } = solo(7, face)
    step(keys.special)
    step(0, 11)
    assert(f.vx * face > 1000)
    step(0, 2)
    const sim = new Prediction(b.map)
    sim.buildings = []
    const copy = readOwner(
      { key: 1, kind: 7, face, ground: f.ground, attack: { move: 'special' } },
      ownerState(f),
    )
    sim.input(copy, keys.special)
    step(keys.special, 4)
    for (let i = 0; i < 4; i++) sim.update(copy)
    assert(f.vx * face < -1000)
    assert.deepEqual([copy.x, copy.y, copy.vx, copy.followTime], [f.x, f.y, f.vx, 0])
  }
})

test('a second neutral input consumes live shots and transforms their pattern', () => {
  for (const [kind, first, after, count] of [
    [0, 'bounce', 'spout', 3],
    [4, 'lance', 'fan', 5],
    [5, 'orbit', 'bounce', 1],
    [6, 'seek', 'pulse', 2],
  ]) {
    const { b, step } = solo(kind)
    step(keys.special)
    step(0, 13)
    step(0)
    const start = [...b.shots]
    assert(start.length && start.every((s) => s.neutral && s.art.pattern === first))
    step(keys.special, 4)
    assert.equal(b.shots.length, count, first)
    assert(b.shots.every((s) => !start.includes(s) && s.art.pattern === after))
  }
})
