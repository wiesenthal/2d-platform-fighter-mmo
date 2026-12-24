import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, step, roster } from '../public/world.js'
import { actionFrame, contact } from '../public/motion.js'
import { Prediction } from '../public/playback.js'
import { ownerState, readOwner } from '../public/movement.js'
import { preview } from '../preview.mjs'

const archer = roster.findIndex((f) => f.discipline.weapon === 'arrow')
const direction = (face) => (face === 1 ? k.right : k.left)

function duel(distance = 85, face = 1, rival = 0) {
  const g = new Battle(298174)
  g.populate = () => {}
  const spawn = (id, fighter, position) => g.add(id, { ...newProfile('F' + id), fighter, position }, () => {})
  // A defender with a buffered dodge moves on the first possible frame.
  const b = spawn(2, rival, face * distance),
    f = spawn(1, archer, 0)
  f.face = face
  b.face = -face
  const play = (mask, n = 1) => {
    g.input(f, mask, false)
    while (n--) g.tick()
  }
  return { g, f, b, spawn, play }
}
test('Vine pull, down throw and a landing spin can each set up an aerial before a buffered dodge', () => {
  for (const face of [-1, 1])
    for (const [setup, spacing, move, damage] of [
      ['rake', 194, 'upAir', 23],
      ['throw', 80, 'forwardAir', 23],
      ['spin', 80, 'forwardAir', 19],
    ]) {
      const { g, f, b, play } = duel(spacing, face)
      let linked = false,
        landed = false
      for (let i = 0; i < 84; i++) {
        let button = 0
        if (setup === 'rake') button = i < 2 ? k.down : i === 2 ? k.down | k.attack : 0
        if (setup === 'throw') button = !i ? k.grab : i >= 12 && i < 24 ? k.down : 0
        if (setup === 'spin') button = !i ? k.jump : i === 18 ? k.attack : 0
        if (b.damage && b.stun <= 4 * step) g.input(b, k.shield)
        if (!linked && b.damage && f.ground >= 0 && f.lock <= 4 * step && !f.freeze) {
          button = k.jump | k.attack | (setup === 'rake' ? k.up : direction(face))
          linked = true
        }
        play(button)
        if (f.attack?.detail?.land) landed = true
        if (b.damage >= damage || b.airDodge) break
      }
      assert.equal(landed, setup === 'spin')
      assert.equal(f.attack?.move, move, setup)
      assert.equal(b.damage, damage, setup)
      assert(!b.airDodge && b.vy < 0)
    }
})

test('The same thrust strikes two opponents with the shaft and the point independently', () => {
  for (const face of [-1, 1])
    for (const [move, light, heavy] of [
      ['forwardAir', 7, 15],
      ['backAir', 8, 18],
      ['power', 12, 23],
      ['side', 10, 19],
    ]) {
      const dir = move === 'backAir' ? -1 : 1
      const { f, g, b, spawn, play } = duel(68 * dir, face)
      const tip = spawn(3, 0, face * dir * 224)
      if (move.endsWith('Air'))
        for (const a of [f, b, tip]) {
          a.y -= 340
          a.ground = -1
        }
      g.start(f, move)
      for (let i = 0; i < 32 && !tip.damage; i++) play(0)
      assert.deepEqual([b.damage, tip.damage], [light, heavy], move)
      assert(tip.vx * face * dir > b.vx * face * dir && b.vx * face * dir > 0)
      const sample = actionFrame(f)
      assert.equal(sample.strokes, sample.weaponPose.strokes)
      assert.equal(sample.parts.at(-1), 'point')
      assert(contact([sample.strokes.at(-1)], f.x, f.y, f.face, tip))
      assert(!contact([sample.strokes.at(-1)], f.x, f.y, f.face, b))
    }
})

test('Holding forward during Briar Sweep advances. A tap stays planted and whiffs at the same distance', () => {
  for (const face of [-1, 1])
    for (const air of [false, true])
      for (const advance of [false, true]) {
        const { f, b, g, play } = duel(428, face)
        if (air)
          for (const p of [f, b]) {
            p.y -= 306
            p.ground = -1
          }
        play(direction(face) | k.special)
        play(advance ? direction(face) : 0, 22)
        assert.equal(g.shots.length, 0)
        if (advance) assert(b.damage === 19 && f.x * face > 92)
        else assert(!b.damage && (air ? f.x * face < 105 : !f.x))
      }
})

test('Only an early draw can turn, jump or shield. A committed draw still fires', () => {
  for (const action of [k.left, k.shield, k.jump])
    for (const late of [true, false]) {
      const { g, f, play } = duel(980)
      play(k.special, late ? 42 : 20)
      play(k.special | action)
      if (!late && action !== k.left) {
        assert(!f.attack && !f.specialCd)
        assert(action === k.jump ? f.vy < 0 : f.guardTime > 0)
      } else assert.equal(f.attack?.move, 'special')
      play(0, 11)
      if (late) assert(g.shots[0]?.vx > 0)
      else if (action === k.left) assert(g.shots[0]?.vx < 0)
      else assert.equal(g.shots.length, 0)
    }
})

test('Last held aim persists when direction and charge are released together', () => {
  for (const aim of [-1, 1])
    for (const bow of [true, false]) {
      const { f, g, play } = duel(980)
      const held = bow ? k.special : k.power
      play(bow ? held : held | k.right, 9)
      play(held | (aim === 1 ? k.down : k.up), 8)
      play(0)
      assert.equal(f.attack.detail.angle, aim)
      assert.equal(g.snapshot().frames.find((a) => a[0] === f.id)[25][7].angle, aim)
      if (bow) {
        assert(aim * g.shots[0].vy > 380)
      } else {
        play(0, 20)
        const [x, y, u, v] = actionFrame(f).strokes.at(-1)
        assert(aim * (v - y) > 8 && u > x)
      }
    }
})

test('Only the full bow pierces a shield and Branch Point splits an airborne arrow into five', () => {
  for (const full of [true, false]) {
    const { b, g, play } = duel(350)
    play(k.special, full ? 65 : 1)
    g.input(b, k.shield)
    play(0, 25)
    assert.equal(b.damage, full ? 34 : 0)
    assert.equal(!b.guardTime, full)
  }
  const { play, g } = duel(1120)
  play(k.special)
  play(0, 17)
  assert.equal(g.shots.length, 1)
  play(k.special)
  play(0, 9)
  assert.equal(g.shots.length, 5)
  assert.equal(new Set(g.shots.map((s) => s.vy)).size, 5)
})

test('Canopy Line attaches to a real lookout, stays pinned in world space and predicts the landing', () => {
  for (const face of [1, -1]) {
    const { g, f, play } = duel(865, face)
    const floor = f.y
    g.buildings = [{ x: 229 * face, y: floor - 148, type: 'lookout' }]
    play(k.up | k.special | direction(face))
    play(0, 4)
    const pin = f.attack.detail.pin
    assert.equal(pin[1], floor - 313)
    assert(pin[0] * face > 101)
    const frame = g.snapshot().frames.find((a) => a[0] === f.id)
    assert.deepEqual(frame[25][7].pin, pin)
    const sim = new Prediction(g.map)
    sim.buildings = g.buildings
    const copy = readOwner(
      { key: f.id, kind: archer, ground: -1, face, attack: { move: 'rise' } },
      JSON.parse(JSON.stringify(ownerState(f))),
    )
    for (let i = 0; i < 62; i++) {
      if (i < 4) {
        const [, , x, y] = actionFrame(f).strokes.at(-1)
        assert.deepEqual([Math.round(f.x) + face * x, Math.round(f.y) + y], pin)
      }
      sim.time = g.time
      sim.update(copy)
      play(0)
      assert.deepEqual([copy.x, copy.y, copy.vx, copy.vy], [f.x, f.y, f.vx, f.vy])
    }
    assert(f.ground === 1 && f.y === pin[1])
    const miss = duel(800, face)
    miss.g.floor = () => []
    miss.play(k.up | k.special | direction(face))
    assert(!miss.f.attack.detail?.pin)
    miss.play(0, 25)
    assert(miss.f.y > floor - 250)
  }
})

test('A high vine catch retracts on the first rival, vaulting on a fresh target and spiking a hurt one', () => {
  for (const damage of [0, 77]) {
    const { f, b, play, spawn } = duel(42)
    const other = spawn(3, 0, 42)
    for (const a of [b, other]) {
      a.y -= 225
      a.ground = -1
    }
    b.damage = damage
    play(k.up | k.special, 4)
    assert(f.attack.detail.catchAt && f.vy < -1200)
    assert(damage ? b.vy > 1100 : b.vy < 0)
    play(0, 11)
    assert(!f.attack && !other.damage)
  }
})

test('Taproot braces against one light hit only when planted, and can turn before the release', () => {
  for (const stance of ['early', 'braced', 'air', 'heavy']) {
    const { f, b, g, play } = duel(820)
    if (stance === 'air') {
      f.y -= 340
      f.ground = -1
    }
    play(k.down | k.special)
    play(0, stance === 'early' ? 7 : 21)
    g.hit(b, f, stance === 'heavy' ? 'power' : 'attack', -1, stance === 'heavy' ? 1 : 0)
    assert(f.damage > 0)
    if (stance === 'braced') {
      assert(!f.stun && f.attack.armored)
      g.hit(b, f, 'attack', -1)
    }
    assert(f.stun && !f.attack, stance)
  }
  const { b, g, play } = duel(-212)
  play(k.down | k.special)
  play(0, 18)
  g.input(b, k.shield)
  play(k.left)
  play(0, 20)
  assert(b.guardTime && !b.damage)
  play(0, 11)
  assert(!b.guardTime && b.damage === 34)
})

test('A second down input can take Taproot through a passable platform during the windup', () => {
  const { f, play, g } = duel(960)
  const floor = f.y
  g.floor = () => [
    [-720, 720, floor - 183, 1],
    [-720, 720, floor, 0],
  ]
  f.ground = 1
  f.y -= 183
  play(k.down | k.special, 4)
  assert.equal(f.ground, 1)
  play(0, 7)
  play(k.down)
  assert(f.ground < 0 && f.drop && f.attack?.move === 'low')
  play(0, 27)
  assert(f.ground === 0 && f.attack?.move === 'low')
})

test('Timberfall leaves a safe turn between its forward and rear axe swings', () => {
  for (const face of [-1, 1]) {
    const { f, b, spawn, play } = duel(150, face)
    const c = spawn(3, 0, -148 * face)
    play(k.power | k.down, 20)
    play(0, 26)
    assert(b.damage > 20 && !c.damage && b.vx * face > 0)
    const turns = []
    for (let i = 0; i < 24; i++) {
      const age = Math.round(f.attack?.age * 60)
      if (age >= 23 && age < 29) {
        const sample = actionFrame(f)
        assert(sample.weaponPose && !sample.strokes.length && !sample.live)
        turns.push(age)
      }
      play(0)
    }
    assert.equal(new Set(turns).size, 6)
    assert.equal(c.damage, b.damage)
    assert(c.vx * face < 0)
  }
})

test('Neutral air and up air each hit three times. Only an axe head below the fighter spikes', () => {
  for (const [move, expected] of [
    ['aerial', [3, 6, 12]],
    ['upAir', [3, 6, 14]],
    ['dive', [22]],
  ]) {
    const rows = preview(archer, move, true)
    assert.deepEqual([...new Set(rows.map(([, , b]) => b[7]))].slice(1), expected)
    const [, , rival] = rows.find(([, , b]) => b[7] === expected.at(-1))
    assert(move === 'dive' ? rival[22] > 1200 : rival[22] < 0)
  }
  const { f, b, play, g } = duel(52)
  for (const a of [f, b]) {
    a.y -= 335
    a.ground = -1
  }
  g.start(f, 'dive')
  play(0, 21)
  assert(b.vy < 0 && b.damage === 12)
})
