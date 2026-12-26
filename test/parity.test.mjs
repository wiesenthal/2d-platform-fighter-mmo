import { Battle, newProfile } from '../battle.mjs'
import { keys as k, step } from '../public/world.js'
import { actionFrame, contact, shotGeometry } from '../public/motion.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Prediction } from '../public/playback.js'
import { ownerState, readOwner } from '../public/movement.js'
import { preview } from '../preview.mjs'

const { jump: H, attack: J, special: B, shield: S, left: L, right: R, up: U, down: D } = k
function duel(kind, d = 85, face = 1, alt = 0, offset = 0) {
  const g = new Battle(298174)
  g.populate = () => {}
  g.floor = () => [[-4000, 4000, 580, 0]]
  const spawn = (id, fighter, position) =>
    g.add(id, { ...newProfile('Player' + id), position, fighter }, () => {})
  const b = spawn(2, 0, d * face),
    f = spawn(1, kind, 0)
  f.face = face
  b.face = -face
  if (alt) {
    for (const a of [f, b]) {
      a.y -= alt
      a.ground = -1
      a.jumps = 1
    }
    b.y += offset
  }
  const play = (mask, n = 1, foe) => {
    g.input(f, mask, false)
    if (foe != null) g.input(b, foe, false)
    while (n--) g.tick()
  }
  return { g, f, b, play, spawn }
}

test('A settled shield can parry on release for four ticks. A miss has recovery on every fighter', () => {
  for (let i = 0; i < 8; i++)
    for (const ticks of [4, 5]) {
      const { g, f, b, play } = duel(i)
      play(S, 8)
      play(0, ticks)
      assert(f.lock > 0)
      g.hit(b, f, 'tilt', -1)
      if (ticks === 4) {
        assert.equal(f.damage, 0)
        assert(b.stun > 0)
      } else assert(f.damage > 0)
    }
})

test('Launch steering uses the final input in hit pause, preserves speed and predicts the same trajectory', () => {
  const turns = []
  for (const last of [U, 0, D]) {
    const { g, f, play } = duel(3, 800, 1, 270)
    Object.assign(f, { freeze: 3 * step, stun: 0.4, launchTime: 0.6, vx: 1380, vy: -421 })
    play(U, 2)
    assert.equal(f.vy, -421)
    g.input(f, last, false)
    const copy = readOwner(
      { key: f.id, kind: f.kind, ground: -1, face: 1 },
      JSON.parse(JSON.stringify(ownerState(f))),
    )
    const sim = new Prediction(g.map)
    for (let i = 0; i < 2 && f.freeze; i++) {
      sim.time = g.time
      sim.update(copy)
      g.tick()
    }
    assert.equal(f.freeze, 0)
    assert.deepEqual([copy.vx, copy.vy], [f.vx, f.vy])
    assert(Math.abs(Math.hypot(f.vx, f.vy) - Math.hypot(1380, -421)) < 1e-5)
    turns.push(f.vy)
  }
  assert(turns[0] < turns[1] - 200 && turns[2] > turns[1] + 200)
})

test('King Lizard, Mike and Turtle Lord commit their tilt angle during startup in either facing', () => {
  for (const kind of [0, 1, 2])
    for (const facing of [1, -1]) {
      const heights = [],
        launches = []
      for (const aim of [U, 0, D]) {
        const { g, f, b, play } = duel(kind, [96, 186, 147][kind], facing)
        play((facing === 1 ? R : L) | J)
        play(aim, 4)
        if (aim) assert.equal(g.snapshot().frames.find((a) => a[0] === f.id)[25][7].angle, aim === U ? -1 : 1)
        for (let i = 0; i < 16 && !b.damage; i++) play(0)
        assert(b.damage > 0)
        const frame = actionFrame(f)
        assert(frame.strokes.length)
        heights.push(frame.strokes.reduce((sum, s) => sum + s[3], 0) / frame.strokes.length)
        launches.push(b.vy)
      }
      assert(heights[0] < heights[1] && heights[1] < heights[2], kind + ': ' + heights)
      assert(launches[0] < launches[1] && launches[1] < launches[2], kind + ': ' + launches)
    }
})

test('Thunder Clap braces against just one light attack from in front', () => {
  const { g, f, b, play } = duel(0)
  play(R | J, 5)
  g.hit(b, f, 'attack', -1)
  assert(!f.damage && f.attack?.armored && !f.stun)
  g.hit(b, f, 'attack', -1)
  assert(f.stun > 0)
  const rear = duel(0, -85)
  rear.play(R | J, 5)
  rear.g.hit(rear.b, rear.f, 'attack', 1)
  assert(rear.f.stun > 0)
})

test('Rail Cut can jump into a slash on clean contact only', () => {
  for (const [gap, guard] of [
    [182, 0],
    [182, S],
    [640, 0],
  ]) {
    const { f, b, play } = duel(1, gap)
    play(R | B, 1, guard)
    play(0, 5)
    const clean = !!b.damage
    assert.equal(clean, gap === 182 && !guard)
    play(H | R | J)
    play(0, 10)
    if (clean) {
      assert.equal(f.attack?.move, 'forwardAir')
      play(0, 12)
      assert.equal(b.damage, 30)
    } else assert(f.ground >= 0)
  }
})

test('Reef Toss gives the healthier passenger more say in the landing, while the thrower picks the launch', () => {
  const spots = []
  for (const [source, target] of [
    [0, 109],
    [0, 0],
    [109, 0],
  ]) {
    const { f, b, play } = duel(2, 94)
    f.damage = source
    b.damage = target
    play(R | B, 1, S)
    play(R, 9, S)
    assert(b.carried)
    for (let i = 0; i < 60 && b.carried; i++) play(R, 1, L)
    assert(!b.carried && b.vx > 0 && b.damage > target)
    spots.push(f.x)
  }
  assert(spots[0] > spots[1] && spots[1] > spots[2], spots.join())
})

test('Double Stitch requires two hits and another press for the third heel', () => {
  for (const input of ['tap', 'held', 'miss']) {
    const { f, b, play } = duel(3, input === 'miss' ? 420 : 88, 1, 380)
    play(R | J)
    play(input === 'held' ? J : 0, 12)
    assert.equal(!!f.attack?.detail?.linked, input !== 'miss')
    play(J)
    play(0, 11)
    if (input === 'tap') {
      assert(f.attack?.detail?.encore)
      assert.equal(b.damage, 25)
      assert(b.vy < -700)
    } else assert.equal(b.damage, input === 'held' ? 17 : 0)
  }
})

test('Silk air specials stack recovery once per cast and clear it on landing', () => {
  for (let casts = 1; casts <= 3; casts++) {
    const { g, f, play } = duel(3, 400, 1, 360)
    for (let i = 0; i < casts; i++) {
      f.riseCd = 0
      g.start(f, i === 1 ? 'side' : 'rise')
      f.attack = null
      f.lock = 0
    }
    assert.equal(f.silkDebt, casts)
    f.y = 579
    f.vy = 220
    play(0)
    assert.equal(f.silkDebt, 0)
    assert.equal(Math.round(f.landing / step), 5 + 6 * casts)
  }
})

test('Briar Sweep can reach a high rival or spike a low rival, with no free hit along the opposite arc', () => {
  for (const [gap, y, aim] of [
    [288, 148, D],
    [251, -152, U],
  ]) {
    for (const direction of [D, U]) {
      const { b, play } = duel(4, gap, 1, 410, y)
      play(R | B)
      play(direction, 19)
      if (direction !== aim) assert.equal(b.damage, 0)
      else {
        assert.equal(b.damage, 19)
        assert(aim === D ? b.vy > 1000 : b.vy < -630)
      }
    }
  }
})

test('Basalt Break has a planted blow and a moving pin. Only the pin carries a shielded rival', () => {
  for (const hold of [false, true]) {
    const { f, b, play } = duel(5, 192)
    play(R | B, 1, S)
    play(hold ? R : 0, 16, S)
    assert.equal(!!b.carried, hold)
    assert.equal(b.damage, 0)
    if (hold) {
      const frame = actionFrame(f)
      assert(!frame.live && frame.joints.every(Number.isFinite))
      play(0, 25)
      assert(!b.carried)
      assert.equal(b.damage, 17)
    } else assert.equal(f.x, 0)
  }
})

test('A third player can break a diving pin before the impact. A chasm is not a floor', () => {
  for (const interrupt of [true, false]) {
    const { g, f, b, play, spawn } = duel(5, 192, 1, 420)
    g.floor = () => []
    play(R | B)
    play(R, 16)
    assert(b.carried)
    if (interrupt) g.hit(spawn(3, 1, 140), f, 'power', -1)
    play(0, interrupt ? 3 : 120)
    assert(!b.carried)
    assert.equal(b.damage, 0)
  }
})

test('Arc Weld locks a stationary angled ray to the charge direction in either facing', () => {
  for (const face of [-1, 1])
    for (const aim of [U, D, 0]) {
      const { g, play } = duel(6, 790, face)
      play(B, 5)
      play(B | aim, 26)
      const s = g.shots.find((s) => s.art.pattern === 'beam')
      assert(s)
      assert.equal(Math.sign(s.vx), face)
      assert.equal(Math.sign(s.vy), aim === U ? -1 : aim === D ? 1 : 0)
      // Test a body near the beam tip and another body across the axis.
      const target = { ...g.fighters.get(2), x: s.x + face * 190, y: s.y + 53 + s.vy * 0.205 }
      const ray = shotGeometry(s)
      assert(contact(ray, s.x, s.y, face, target))
      if (aim) assert(!contact(ray, s.x, s.y, face, { ...target, y: 580 }))
      const point = [s.x, s.y]
      play(0)
      assert.deepEqual([s.x, s.y], point)
    }
})

test('Altitude Lock can be cut, dodged out of, or converted into a three-part upward juggle', () => {
  for (const input of [D, S, U | J]) {
    const { f, play } = duel(6, 780)
    play(U | B, 13)
    assert(f.vy < 0)
    play(input)
    if (input === D) assert(f.vy > 0 && !f.attack)
    else if (input === S) assert(f.airDodge)
    else assert.equal(f.attack?.move, 'upAir')
  }
  const { b, play } = duel(6, 32, 1, 340, -112)
  const hits = []
  for (let i = 0; i < 28; i++) {
    const d = b.damage
    play(!i ? U | J : 0)
    if (b.damage > d) hits.push(b.damage)
  }
  assert.deepEqual(hits, [3, 6, 13])
})

test('Slipstream stops at the first body, respects a block and rebounds from an airborne spike', () => {
  for (const guard of [S, 0]) {
    const { f, b, play, spawn } = duel(7, 210)
    const other = spawn(3, 1, 223)
    play(R | B, 1, guard)
    play(0, 9)
    assert(f.attack.detail?.stopped)
    assert.equal(!!b.damage, !guard)
    if (!guard) assert(actionFrame(f).live && b.vy < -600)
    const x = f.x
    play(0, 10)
    assert(f.x < x + 35)
    assert.equal(other.damage, 0)
  }
  const { f, b, play } = duel(7, 173, 1, 346)
  play(R | B)
  play(0, 9)
  assert(f.vy < 0 && b.vy > 900)
})

test('Slipstream uppercut leaves a short opening for a buffered up air', () => {
  const { f, b, play } = duel(7, 210)
  let queued = false
  for (let i = 0; i < 30; i++) {
    let input = !i ? R | B : 0
    if (!queued && b.damage && f.lock <= 4 * step && !f.freeze) {
      input = U | J
      queued = true
    }
    play(input)
  }
  assert(queued)
  assert.equal(b.damage, 27)
})

test('Landing between kicks opens a forward air for Troll and Captain Man before an attempted escape', () => {
  for (const [kind, when, first, total, follow] of [
    [5, 27, 7, 20, 28],
    [7, 29, 4, 12, 26],
  ]) {
    const air = duel(kind, 85, 1, 329)
    air.play(J)
    air.play(0, 24)
    assert.equal(air.b.damage, total)
    const { f, b, play } = duel(kind, 80)
    const hits = []
    let queued = false
    for (let i = 0; i < 68; i++) {
      let mask = !i ? H : i === when ? J : 0
      if (!queued && b.damage && f.ground >= 0 && !f.freeze && f.lock <= 4 * step) {
        queued = true
        mask = H | R | J
      }
      const prev = b.damage
      play(mask, 1, b.damage && b.stun <= 4 * step ? S : 0)
      if (b.damage !== prev) hits.push([f.attack?.move, b.damage])
    }
    assert.deepEqual(hits, [
      ['aerial', first],
      ['forwardAir', follow],
    ])
  }
})

test('A late second heel alone cannot unlock the third kick', () => {
  const { f, b, play } = duel(3, 420, 1, 380)
  play(R | J)
  play(0, 9)
  b.x = 85
  play(0, 3)
  assert(b.damage > 0 && !f.attack?.detail?.linked)
  play(J)
  play(0, 9)
  assert(!f.attack?.detail?.encore)
})

test('The rival demos actually catch the shield, finish Double Stitch and approach from outside jab range', () => {
  const pin = preview(5, 'side', true)
  assert(pin.some(([actor]) => actor[25]?.[5] === 'pin'))
  assert.equal(pin.at(-1)[2][7], 17)
  const kicks = preview(3, 'forwardAir', true)
  assert.deepEqual([...new Set(kicks.map(([, , b]) => b[7]))], [0, 6, 17, 25])
  const rush = preview(7, 'side', true)
  assert(rush[0][2][3] - rush[0][0][3] > 190)
  assert(rush.at(-1)[2][7] > 0)
})
