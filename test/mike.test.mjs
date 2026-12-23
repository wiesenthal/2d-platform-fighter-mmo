import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, roster, step } from '../public/world.js'
import { actionFrame, contact } from '../public/motion.js'
import { airFrames, groundedFrames } from '../public/commands.js'
import { Prediction } from '../public/playback.js'
import { ownerState, readOwner } from '../public/movement.js'
import { preview } from '../preview.mjs'

const mike = roster.findIndex((f) => f.discipline.weapon === 'fork')
function duel(distance = 90, face = 1, opponent = 0) {
  const g = new Battle(298174)
  g.populate = () => {}
  g.floor = () => [[-2000, 2000, 580, 0]]
  const spawn = (id, fighter, position) => g.add(id, { ...newProfile('p' + id), fighter, position }, () => {})
  // Update the defender first. A dodge at the first legal tick beats a late attack.
  const target = spawn(2, opponent, distance * face)
  const f = spawn(1, mike, 0)
  f.face = face
  target.face = -face
  const play = (input, frames = 1) => {
    g.input(f, input, false)
    for (let n = 0; n < frames; n++) g.tick()
  }
  return { g, f, target, play }
}

test('a falling Bell Arc, down tilt and vertical throws lead into up air against a buffered dodge', () => {
  for (const face of [1, -1]) {
    for (const opener of ['sweep', 'down', 'up', 'fall', 'early']) {
      const { g, f, target, play } = duel(94, face)
      if (opener === 'sweep') play(k.attack | k.down)
      if (opener === 'down' || opener === 'up') {
        play(k.grab)
        play(0, 9)
        play(opener === 'up' ? k.up : k.down, 13)
      }
      if (opener === 'fall') {
        play(k.jump)
        play(0, 18)
        play(k.attack)
      }
      if (opener === 'early') play(k.jump | k.attack)
      let jump = false
      for (let i = 0; i < 72; i++) {
        if (target.damage && target.stun <= 4 * step) g.input(target, k.shield)
        const link = target.damage && !jump && f.ground >= 0 && f.lock <= 4 * step && !f.freeze
        if (link) jump = true
        play(link ? k.jump | k.attack | k.up : 0)
        if (f.chain?.hits === 2 || target.airDodge) break
      }
      const label = opener + ' ' + face
      assert(target.damage > 0, label)
      if (opener === 'early') {
        assert(target.airDodge && f.chain.hits === 1, label)
      } else {
        assert.equal(f.chain.hits, 2, label)
        assert.equal(f.attack?.move, 'upAir', label)
        assert(target.vy < 0 && !target.airDodge, label)
      }
    }
  }
})

test('sword aerials preserve fall speed on contact and only the centered downward thrust spikes', () => {
  for (const [move, frame, x, y, spike] of [
    ['aerial', 17, 0, 105, false],
    ['forwardAir', 19, 97, 85, false],
    ['backAir', 9, -96, 0, false],
    ['upAir', 15, 0, -96, false],
    ['dive', 16, 25, 122, true],
    ['dive', 23, -9, 120, false],
  ]) {
    const { g, f, target } = duel(x)
    Object.assign(f, { ground: -1, y: 122, vy: 510 })
    Object.assign(target, { ground: -1, y: 122 + y })
    g.start(f, move)
    f.attack.age = frame * step
    const s = actionFrame(f)
    assert.deepEqual(s.strokes, s.bladePose.strokes)
    g.melee(f, f.attack, s)
    assert(target.damage > 0, move)
    assert.equal(f.vy, 510, move)
    assert.equal(target.vy > 0, spike, move)
  }
  assert(airFrames[mike].backAir[0] < airFrames[mike].forwardAir[0])
})

test('two cuts have an exposed turn and the rear cut is stronger', () => {
  const strikes = []
  for (const [frame, x] of [
    [9, 127],
    [16, 0],
    [24, -127],
  ]) {
    const { g, f, target } = duel(x)
    g.start(f, 'downPower')
    Object.assign(f.attack, { age: frame * step, charging: false })
    const s = actionFrame(f)
    assert(s.bladePose)
    if (frame === 16) {
      assert(!s.live && s.strokes.length === 0)
    } else {
      g.melee(f, f.attack, s)
      assert(target.damage > 0 && Math.sign(target.vx) === Math.sign(x))
      strikes.push(target.damage)
    }
  }
  assert(strikes[1] > strikes[0])
  assert(groundedFrames[mike].power[0] > groundedFrames[mike].upPower[0])
})

test('Rail Cut charges travel instead of sword length, travels level and brakes on contact', () => {
  for (const face of [1, -1]) {
    const run = (hold, range) => {
      const { f, play, target } = duel(range, face)
      Object.assign(f, { ground: -1, y: -720 })
      play((face === 1 ? k.right : k.left) | k.special, hold)
      play(0, 5)
      const y = f.y
      const [a, b, c, d] = actionFrame(f).strokes[0]
      for (let i = 0; i < 24 && f.attack && actionFrame(f).live; i++) {
        assert.equal(f.y, y)
        play(0)
      }
      assert.equal(target.damage, 0)
      return [f.x * face, Math.round(Math.hypot(a - c, b - d))]
    }
    const [tap, short] = run(1, 990),
      [full, long] = run(38, 990)
    assert.equal(short, long)
    assert(full > tap + 280)
    const { f, play, target } = duel(345, face)
    play((face === 1 ? k.right : k.left) | k.special, 38)
    play(0, 32)
    assert(target.damage && f.x * face < 230 && f.vx === 0)
  }
})

test('Counterweight connects on ascent, descent and only then on the actual floor', () => {
  for (const floor of [580, 380]) {
    const { g, f, target, play } = duel(55)
    if (floor < 580)
      g.floor = () => [
        [-500, 500, floor, 2],
        [-2000, 2000, 580, 0],
      ]
    const contacts = []
    for (let n = 0; n < 84; n++) {
      const before = target.damage
      play(n ? 0 : k.up | k.special)
      if (target.damage > before) contacts.push([actionFrame(f).beat, f.y, f.ground, target.vy])
    }
    assert.deepEqual(
      contacts.map((row) => row[0]),
      [1, 2, 3],
    )
    assert(contacts[0][3] < 0 && contacts[1][3] > 0 && contacts[2][3] < 0)
    assert.equal(contacts[2][1], floor)
    assert(f.ground >= 0 && !f.attack && !f.lock && f.x < 60)
  }
})

test('early plunge remains committed through a replay and cannot become a third jump', () => {
  const { g, f, play } = duel(975)
  play(k.rise)
  play(k.down, 14)
  assert(f.vy > 900 && !f.jumps)
  const sim = new Prediction(g.map)
  sim.buildings = []
  sim.floor = g.floor
  const clone = readOwner(
    { key: 1, kind: mike, face: 1, ground: -1, attack: { move: 'rise' } },
    JSON.parse(JSON.stringify(ownerState(f))),
  )
  for (let n = 0; n < 35; n++) {
    const mask = n === 0 ? k.jump : 0
    sim.input(clone, mask)
    sim.update(clone)
    play(mask)
    for (const key of ['x', 'y', 'vx', 'vy', 'jumps', 'lock', 'ground']) assert.equal(clone[key], f[key], key)
  }
  assert.equal(f.ground, 0)
})

test('a missed counter is punishable, and a successful one faces its source and scales with the blow', () => {
  const miss = duel(61)
  miss.play(k.down | k.special)
  miss.play(0, 23)
  assert(!miss.target.damage && !miss.g.shots.length && miss.f.lock > 0)
  miss.g.hit(miss.target, miss.f, 'attack', -1)
  assert(miss.f.damage > 0)
  const reply = (move, x) => {
    const { g, f, target, play } = duel(x)
    play(k.down | k.special)
    play(0, 6)
    const before = { ...target }
    g.hit(target, f, move, -Math.sign(x), 0.75)
    for (let n = 0; n < 15 && !target.damage; n++) play(0)
    assert.equal(f.damage, 0)
    assert.equal(f.face, Math.sign(x))
    assert(target.damage && contact(actionFrame(f).strokes, f.x, f.y, f.face, before))
    return target.damage
  }
  assert(reply('power', -96) > reply('attack', 96))
})

test('a charged release braces for one light hit and overlapping vents hit a rival once', () => {
  const { g, f, play, target } = duel(132)
  play(k.special, 38)
  play(0)
  g.hit(target, f, 'attack', -1)
  assert.equal(f.damage, 0)
  play(0, 32)
  assert(target.damage > 16 && target.damage <= 29)
  assert.equal(f.chain.hits, 1)
  const second = duel()
  second.play(k.special, 38)
  second.play(0)
  for (let i = 0; i < 2; i++) second.g.hit(second.target, second.f, 'attack', -1)
  assert(second.f.damage > 0 && !second.f.attack)
})

test('a juggle finisher can break the tether at high damage, a light counter does not at low damage', () => {
  for (const [move, damage, ko] of [
    ['upAir', 135, true],
    ['aerial', 135, false],
    ['low', 25, false],
  ]) {
    const { g, f, target, play } = duel(90, 1, 6)
    target.damage = damage
    g.hit(f, target, move, 1, move === 'low' ? 0.42 : 0, false, roster[mike].kit[move], { t: 0.55 })
    play(0, 88)
    assert.equal(!!target.dead, ko, move)
  }
  const demo = preview(mike, 'low', true)
  assert(demo.some(([, , b]) => b[25]?.[0] === 'attack'))
  assert(demo.some(([a]) => a[20] > 0))
})
