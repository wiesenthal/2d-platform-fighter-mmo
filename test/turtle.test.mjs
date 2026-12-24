import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, step, roster } from '../public/world.js'
import { actionFrame, contact } from '../public/motion.js'
import { Prediction } from '../public/playback.js'
import { ownerState, readOwner } from '../public/movement.js'
import { preview } from '../preview.mjs'

const shell = roster.findIndex((f) => f.discipline.weapon === 'shell')
const direction = (face) => (face === 1 ? k.right : k.left)

function duel(distance = 85, face = 1, rival = 0) {
  const g = new Battle(298174)
  g.populate = () => {}
  const spawn = (id, fighter, position) => g.add(id, { ...newProfile('F' + id), fighter, position }, () => {})
  // A defender with a buffered dodge moves on the first possible frame.
  const b = spawn(2, rival, face * distance),
    f = spawn(1, shell, 0)
  f.face = face
  b.face = -face
  const play = (mask, n = 1) => {
    g.input(f, mask, false)
    while (n--) g.tick()
  }
  return { g, f, b, spawn, play }
}

test('Vault catches through shield, steers in either direction and waits for a real landing', () => {
  for (const face of [1, -1])
    for (const height of [0, 450])
      for (const steer of [face, -face, 0]) {
        const { g, f, b, play } = duel(92, face)
        if (height) {
          for (const actor of [f, b]) {
            actor.ground = -1
            actor.y -= height
          }
        } else g.input(b, k.shield)
        play(direction(face) | k.special)
        play(0, 8)
        assert.equal(b.carried?.by, f.id)
        assert(!b.guardTime && !actionFrame(f).live)
        const x = f.x
        let ticks = 0
        while (b.carried && ticks++ < 70) {
          assert(f.ground < 0 && b.damage === 0)
          play(steer ? direction(steer) : 0)
        }
        assert(ticks >= 20 && ticks < 70)
        assert(f.ground >= 0 && !b.carried && !f.attack)
        if (steer) assert((f.x - x) * steer > 90)
        assert.equal(Math.sign(b.vx), steer || -face)
        assert.equal(b.damage, 21)
      }
})

test('A vault lands early on a raised walkway, can be steered past the edge and never slams over a void', () => {
  function land(ledgeEnd, floor) {
    const { g, f, b, play } = duel(88)
    const ledge = [-100, ledgeEnd, 490, 1]
    g.floor = (x) => [...(x <= ledgeEnd ? [ledge] : []), ...(floor ? [[-1500, 1500, 810, 0]] : [])]
    play(k.right | k.special, 9)
    assert(b.carried)
    for (let i = 0; i < 110 && b.carried; i++) play(k.right)
    return { f, b }
  }
  const high = land(400, true)
  assert.equal(high.f.y, 490)
  assert.equal(high.b.damage, 21)
  const low = land(52, true)
  assert.equal(low.f.y, 810)
  assert.equal(low.b.damage, 21)
  const pit = land(52, false)
  assert(pit.f.dead && !pit.b.carried && !pit.b.damage)
})

test('Out of shield the shell spins along the ground. Only fresh aerial taps increase height and there is a cap', () => {
  const { g, f, b, play } = duel(59)
  play(k.shield, 4)
  play(k.shield | k.up | k.special)
  assert(!f.guardTime && f.attack?.move === 'rise')
  for (let i = 0; i < 41; i++) {
    play(0)
    assert.equal(f.ground, 0)
    assert.equal(f.vy, 0)
  }
  assert.equal(b.damage, 13)
  assert.equal(f.chain.hits, 3)
  function height(inputs, hold = false) {
    const { f, play } = duel(760)
    f.ground = -1
    f.y -= 130
    for (let i = 0; i < 36; i++) play(!i ? k.special | k.up : hold || inputs.includes(i) ? k.special : 0)
    assert.equal(f.jumps, 0)
    assert.equal(f.queue, 0)
    return 450 - f.y
  }
  const tap = height([])
  assert.equal(height([], true), tap)
  const boosted = height([6, 12, 18])
  assert(boosted > tap + 170)
  assert.equal(boosted, height([6, 12, 18, 24, 30]))
})

test('Only the direct plunge breaks shields. A scoop and its plunge cannot stack both landing waves', () => {
  const { g, b, play } = duel(78)
  g.input(b, k.shield)
  play(k.down | k.special)
  play(0, 9)
  assert(b.guardTime && !b.damage)
  play(0, 5)
  assert(!b.guardTime && b.damage === 18 && b.vy > 0)
  const crash = duel(78)
  const far = crash.spawn(3, 1, -185)
  crash.play(k.down | k.special)
  crash.play(0, 28)
  assert(crash.b.vy < -700 && crash.b.ground < 0)
  crash.play(0, 26)
  assert.equal(crash.b.damage, 23)
  assert.equal(far.damage, 10)
  const air = duel(30)
  air.f.ground = -1
  air.f.y -= 215
  air.play(k.special | k.down)
  air.play(0, 32)
  assert.equal(air.b.damage, 18)
})

test('Fire loses damage and effective reach as heat builds and cools between breaths', () => {
  const { g, f, play } = duel(780)
  const seen = new Map()
  for (let i = 0; i < 74; i++) {
    play(k.special | (i > 35 ? k.down : i > 12 ? k.up : 0))
    for (const s of g.shots) if (s.art.pattern === 'ember') seen.set(s.sid, s.art)
  }
  const flame = [...seen.values()]
  const reach = (s) => s.speed * s.life
  assert(flame.length >= 8 && flame.some((a) => a.vy < 0) && flame.some((a) => a.vy > 350))
  assert(reach(flame[0]) > 2 * reach(flame.at(-1)))
  assert(flame[0].damage > flame.at(-1).damage)
  play(0, 91)
  assert(f.breathHeat > 0 && !f.followTime)
  play(k.special, 9)
  assert(reach(g.shots[0].art) < reach(flame[0]))
  play(0, 240)
  assert.equal(f.breathHeat, 0)
  play(k.special, 9)
  assert.equal(reach(g.shots[0].art), reach(flame[0]))
})

test('Taking damage without flinching is limited by percent, launch strength and attack timing', () => {
  for (const state of ['weak', 'hurt', 'air', 'brace', 'heavy', 'early']) {
    const { g, f, b } = duel(80, 1, 1)
    b.combo = 1
    if (state === 'hurt') f.damage = 90
    if (state === 'air') f.ground = -1
    g.start(f, 'power')
    f.attack.charging = false
    if (state === 'brace' || state === 'heavy') f.attack.age = f.attack.delay - 2 * step
    const before = f.damage
    g.hit(b, f, state === 'heavy' ? 'power' : state === 'early' || state === 'brace' ? 'tilt' : 'attack', -1)
    assert(f.damage > before)
    if (state === 'weak' || state === 'brace') assert(!f.stun && f.attack, state)
    else assert(f.stun && !f.attack, state)
  }
})

test('At low damage, up throw and a timed neutral air each lead into forward air before a buffered escape', () => {
  for (const face of [1, -1])
    for (const grab of [true, false]) {
      const { g, f, b, play } = duel(85, face)
      let linked = false
      for (let i = 0; i < 85; i++) {
        let button = grab
          ? !i
            ? k.grab
            : i >= 12 && i < 24
              ? k.up
              : 0
          : !i
            ? k.jump
            : i === 11
              ? k.attack
              : 0
        if (b.damage && b.stun <= 4 * step) g.input(b, k.shield)
        if (!linked && b.damage && f.ground >= 0 && f.lock <= 4 * step && !f.freeze) {
          button = k.jump | direction(face) | k.attack
          linked = true
        }
        play(button)
        if (f.chain?.hits === (grab ? 2 : 4) || b.airDodge) break
      }
      assert.equal(f.attack?.move, 'forwardAir')
      assert.equal(b.damage, grab ? 25 : 30)
      assert(!b.airDodge && b.vy < 0 && b.vx * face > 0)
    }
})

test('Stern Kick hits behind, the forward swipe hits ahead, and only the early dive spikes', () => {
  for (const [move, dx, dy, age] of [
    ['backAir', -108, 0, 10],
    ['forwardAir', 119, 0, 14],
    ['dive', 0, 114, 17],
    ['dive', 0, 114, 32],
  ]) {
    const { g, f, b } = duel(dx)
    f.ground = b.ground = -1
    f.y = 110
    b.y = 110 + dy
    g.start(f, move)
    f.attack.age = age * step
    const a = actionFrame(f)
    assert(contact(a.strokes, f.x, f.y, 1, b))
    if (dx) assert(!contact(a.strokes, f.x, f.y, -1, b))
    const wire = preview(shell, move, true)
    assert(wire.some(([, , rival]) => rival[7]))
    g.melee(f, f.attack, a)
    if (dx) assert(Math.sign(b.vx) === Math.sign(dx))
    assert(move === 'dive' && age === 17 ? b.vy > 1000 : b.vy < 0)
  }
})

test('Mid-move prediction preserves vault, rising taps and sustained breath', () => {
  for (const move of ['side', 'rise', 'special']) {
    const { g, f, play } = duel(move === 'side' ? 85 : 760)
    if (move === 'rise') {
      f.ground = -1
      f.y -= 65
    }
    play(k.special | (move === 'side' ? k.right : move === 'rise' ? k.up : 0), 11)
    const owner = JSON.parse(JSON.stringify(ownerState(f)))
    const a = g.snapshot().frames.find((row) => row[0] === f.id)[25]
    const copy = readOwner(
      {
        key: f.id,
        kind: f.kind,
        face: f.face,
        ground: f.ground,
        attack: { move, grip: a[5], gripFrame: a[6], charging: f.attack.charging },
      },
      owner,
    )
    const sim = new Prediction(g.map)
    sim.buildings = []
    for (let i = 0; i < (move === 'special' ? 91 : 18); i++) {
      const button =
        move === 'rise' ? (i === 2 || i === 9 ? k.special : 0) : move === 'side' ? k.left : k.special
      sim.input(copy, button, false)
      sim.update(copy)
      play(button)
      for (const key of ['x', 'y', 'vx', 'vy', 'breathHeat', 'ground'])
        assert.equal(copy[key], f[key], move + ' ' + key)
      assert.equal(copy.attack?.charge, f.attack?.charge)
      assert.deepEqual(actionFrame(copy), actionFrame(f))
    }
  }
})

test('Plunge bounces once at the same height on both peers, scales with damage and clears on interruption', () => {
  function impact(damage, interrupt = false) {
    const { g, b, play, spawn } = duel(76)
    b.damage = damage
    play(k.down | k.special)
    for (let i = 0; !b.slamBounce && i < 30; i++) play(0)
    assert(b.slamBounce > 0 && b.ground < 0 && b.vy > 0)
    if (interrupt) {
      const other = spawn(3, 1, 105)
      g.hit(other, b, 'upAir', -1)
      assert.equal(b.slamBounce, 0)
      return
    }
    const sim = new Prediction(g.map)
    sim.buildings = []
    const copy = readOwner(
      { key: b.id, kind: b.kind, face: b.face, ground: b.ground },
      JSON.parse(JSON.stringify(ownerState(b))),
    )
    for (let i = 0; i < 14 && b.slamBounce; i++) {
      sim.update(copy)
      play(0)
      for (const key of ['y', 'vy', 'launchTime', 'slamBounce', 'ground'])
        assert.equal(copy[key], b[key], key)
    }
    assert.equal(b.slamBounce, 0)
    assert(b.vy < 0)
    return -b.vy
  }
  assert(impact(80) > impact(0) + 400)
  impact(42, true)
})
