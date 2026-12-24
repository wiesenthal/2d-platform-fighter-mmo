import { test } from 'node:test'
import assert from 'node:assert/strict'
import { changes, frameIndex, SnapshotReader } from '../public/snapshots.js'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, roster, step } from '../public/world.js'
import { gamepadMask } from '../public/commands.js'
import { actionFrame } from '../public/motion.js'
import { ownerState, readOwner } from '../public/movement.js'
import { DisplayClock, FrameInbox, Prediction } from '../public/playback.js'

function duel(kind = 0) {
  const game = new Battle(298174)
  game.populate = () => {}
  const path = [-5000, 5000, 580, 0]
  game.floor = () => [path]
  const f = game.add(1, { ...newProfile('Test'), position: 0, fighter: kind }, () => {})
  function hold(mask, ticks = 1) {
    game.input(f, mask)
    for (let i = 0; i < ticks; i++) game.tick()
  }
  return { game, f, hold }
}

test('every short hop attack from standing reaches its active hitbox before landing in either facing', () => {
  for (const [kind, spec] of roster.entries())
    for (const face of [-1, 1])
      for (const [direction, move] of [
        [0, 'aerial'],
        [face === 1 ? k.right : k.left, 'forwardAir'],
        [face === 1 ? k.left : k.right, 'backAir'],
        [k.up, 'upAir'],
        [k.down, 'dive'],
      ]) {
        const { f, hold } = duel(kind)
        f.face = face
        hold(direction | k.jump | k.attack)
        const label = spec.name + ' ' + move
        assert.equal(f.attack?.move, move, label)
        assert.equal(f.face, face, label)
        assert.equal(f.jumps, 1, label)
        let active = 0
        for (let tick = 0; tick < 80 && f.ground < 0; tick++) {
          if (f.attack && actionFrame(f).strokes.length) active++
          hold(0)
        }
        assert(active > 0, label)
        assert.equal(f.ground, 0, label)
      }
})

test('early release and jump plus attack give a short hop, holding jump preserves the full jump and second jump', () => {
  for (const kind of roster.keys()) {
    function apex(release, attack = 0) {
      const { f, hold } = duel(kind)
      for (let i = 0; i < 55; i++) {
        hold((i < release ? k.jump : 0) | attack)
        if (f.vy >= 0) return 580 - f.y
      }
    }
    const full = apex(55),
      short = apex(1)
    assert(short > 64 && full > short * 1.7)
    assert(Math.abs(apex(4) - short) < 4)
    assert(apex(55, k.attack | k.left) < full * 0.62)
    const { f, hold } = duel(kind)
    hold(k.jump, 2)
    hold(0, 8)
    hold(k.jump)
    hold(0)
    assert(f.vy < -680 && !f.jumps)
  }
})

test('a tap on descent fast falls through release. Holding down from takeoff does not', () => {
  for (const [kind, spec] of roster.entries()) {
    const { hold, f } = duel(kind)
    hold(k.jump | k.down, 36)
    assert(f.vy > 0 && f.vy < 500)
    hold(0)
    hold(k.down)
    hold(0)
    assert(f.vy >= spec.motion.fastFall)
  }
})

test('air dodge aims in eight directions independent of facing. Neutral stays still, with less recovery', () => {
  for (const kind of roster.keys()) {
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) {
        const { game, f, hold } = duel(kind)
        Object.assign(f, { ground: -1, y: -650, jumps: 1 })
        const aim = (x < 0 ? k.left : x ? k.right : 0) | (y < 0 ? k.up : y ? k.down : 0)
        game.input(f, aim | k.shield)
        hold(0)
        assert.equal(f.face, 1)
        assert.equal(Math.sign(f.vx), x)
        assert.equal(Math.sign(f.vy), y)
        assert.equal(Math.round(f.lock / step), x || y ? 31 : 20)
        assert(f.inv > 0 && f.dash > 0)
        hold(0, 52)
        assert.equal(f.ground, -1)
        hold(k.shield)
        assert(!f.dash)
        hold(0, 90)
        assert(!f.airDodge && f.ground === 0)
      }
  }
})

test('right stick aims a back aerial while the left stick drifts forward and vice versa', () => {
  for (const x of [1, -1]) {
    const { f, hold } = duel(1)
    hold(k.jump, 9)
    hold(gamepadMask({ axes: [x, 0, -x, 0], buttons: {} }))
    assert.equal(f.attack.move, x === 1 ? 'backAir' : 'forwardAir')
    assert.equal(f.face, 1)
    assert.equal(f.mask & (k.left | k.right), x === 1 ? k.right : k.left)
  }
})

test('a network burst presents one fresh frame with bounded interpolation history and every event in order', () => {
  const q = new FrameInbox(),
    history = [],
    shown = []
  for (let tick = 2; tick <= 180; tick += 2) q.push({ tick, events: [['hit', tick]] }, 3380 + tick)
  q.push({ tick: 179, events: [['hit', 179]] }, 3800)
  for (let i = 0; i < 2; i++)
    q.flush(
      (packet) => history.push(packet.tick),
      (packet, at) => shown.push({ packet, at }),
    )
  assert.deepEqual(history, [174, 176, 178])
  assert.equal(shown.length, 1)
  assert.equal(shown[0].at, 3560)
  assert.equal(shown[0].packet.tick, 180)
  assert.deepEqual(
    shown[0].packet.events.map((e) => e[1]),
    Array.from({ length: 90 }, (_, i) => 2 * i + 2),
  )
})

test('callback lateness stays below one world unit of stride error, including past 600 m east', () => {
  const clock = new DisplayClock()
  let t = 1000,
    prev = clock.sample(t, t + 4)
  for (let i = 0; i < 320; i++) {
    const dt = [16.67, 8.33, 16.67, 33.33, 16.67][i % 5]
    t += dt
    const now = clock.sample(t, t + [2, 6, 1, 14, 0][i % 5])
    const x = (s) => 12000 + s * 0.558
    assert(Math.abs(x(now) - x(prev) - dt * 0.558) < 0.3)
    prev = now
  }
  assert.equal(clock.sample(t + 1500, t + 1510), t + 1510)
})

test('the local predictor replays jump release, steering and an air dodge from the owner packet', () => {
  for (const kind of roster.keys()) {
    const { game, hold, f } = duel(kind)
    hold(k.jump, 2)
    const local = new Prediction(game.map)
    local.buildings = []
    local.floor = game.floor
    const clone = () =>
      readOwner(
        { key: f.id, kind, ground: f.ground, face: f.face },
        JSON.parse(JSON.stringify(ownerState(f))),
      )
    let echo = clone()
    for (let i = 0; i < 62; i++) {
      const mask = i === 8 ? k.up | k.left | k.shield : i < 8 ? k.right : 0
      if (i === 12) echo = clone()
      local.input(echo, mask)
      local.time = game.time + step
      local.update(echo)
      hold(mask)
      for (const k of [
        'x',
        'y',
        'vy',
        'vx',
        'ground',
        'jumps',
        'airDodge',
        'evadeLanding',
        'hopWindow',
        'lock',
      ])
        assert.equal(echo[k], f[k], roster[kind].name + ' ' + k + ' at ' + i)
    }
  }
})

test('B followed by back reverses a neutral cast and drift once. Back before B remains a side special', () => {
  for (const [kind, spec] of roster.entries()) {
    const { f, hold } = duel(kind)
    hold(k.right | k.jump, 10)
    hold(k.special)
    assert.equal(f.attack.move, 'special')
    assert(f.vx > 0)
    hold(k.left | k.special)
    assert(f.vx < 0 && f.face === -1 && f.attack.face === -1, spec.name)
    hold(k.special)
    hold(k.right | k.special)
    // Archera can turn her bow again during the early draw without reversing momentum twice.
    assert.equal(f.attack.face, spec.kit.special.cancelUntil ? 1 : -1)
    assert(f.vx < 0, spec.name)
    const side = duel(kind)
    side.hold(k.jump, 10)
    side.hold(k.left | k.special)
    assert.equal(side.f.attack.move, 'side')
  }
})

test('jump attacks, upward specials and charged up strikes can come directly out of shield', () => {
  for (const kind of roster.keys())
    for (const [mask, move] of [
      [k.jump | k.attack, 'aerial'],
      [k.up | k.special, 'rise'],
      [k.up | k.power, 'upPower'],
      [k.attack, 'grab'],
    ]) {
      const { f, hold } = duel(kind)
      hold(k.shield, 8)
      hold(k.shield | mask)
      assert(!f.guardTime)
      assert.equal(f.attack?.move, move, roster[kind].name)
    }
})

test('all eight recoveries respond to input after takeoff', () => {
  function fly(kind, steer) {
    const { f, hold } = duel(kind)
    if (kind === 2) {
      f.ground = -1
      f.y -= 45
    }
    hold(k.up | k.special)
    hold(steer, 18)
    return { x: f.x, height: 580 - f.y }
  }
  for (const [i, spec] of roster.entries()) {
    const dir = [k.down, k.down, k.right, k.left, k.left, k.left, k.right, k.left][i]
    const neutral = fly(i, 0),
      adjusted = fly(i, dir)
    assert(Math.hypot(neutral.x - adjusted.x, neutral.height - adjusted.height) > 55, spec.name)
    if (i === 0 || i === 1) assert(adjusted.height < neutral.height - 80)
    if (i === 2) assert(adjusted.x > neutral.x + 120 && adjusted.height < neutral.height)
    if (i === 7) assert(adjusted.x < neutral.x - 100 && adjusted.height > neutral.height + 25)
  }
})

test('compact snapshots preserve unchanged actors, launch lines and animations through loss and reentry', () => {
  const row = [
    1,
    0,
    'Fern',
    12020,
    518,
    1,
    'run',
    12,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    -1,
    6,
    false,
    false,
    0,
    385,
    0,
    0,
    0,
    null,
    0,
    0,
  ]
  const rival = [...row]
  rival[0] = -3
  rival[2] = 'Yun'
  const snap = new SnapshotReader()
  const frames = [row, rival]
  assert(snap.read({ frames, tick: 1 }))
  const strike = [...row]
  strike[25] = ['dive', 11, 175, 100, 0]
  strike[6] = 'dive'
  strike[3] = 12038
  const withLine = [...strike, [11950, 518, 1240]]
  const cases = [[rival, strike], [withLine], [row, rival]]
  let prior = frames
  for (const [i, rows] of cases.entries()) {
    const packet = { tick: i + 2, base: i + 1, frames: changes(rows, frameIndex(prior)) }
    if (!i) assert.equal(packet.frames[0], -3)
    assert(snap.read(packet))
    assert.deepEqual(packet.frames, rows)
    prior = rows
  }
  assert(!snap.read({ tick: 7, base: 6, frames: [1] }))
  assert(snap.read({ tick: 8, frames }))
  assert.deepEqual(frames[0][25], null)
})
