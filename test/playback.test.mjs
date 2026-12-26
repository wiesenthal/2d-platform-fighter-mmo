import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys, roster, step } from '../public/world.js'
import { ownerState, readOwner, stateOf } from '../public/movement.js'
import { Playback, Prediction, remotePose, drawShots } from '../public/playback.js'

const ms = step * 1000
function fixture(kind = 0) {
  const road = new Battle(298174)
  road.populate = () => {}
  const f = road.add(3, { ...newProfile('Test'), fighter: kind, position: 0 }, () => {})
  const local = new Prediction(road.map)
  const clock = new Playback()
  function receive(at, seq = 0, inputAt = 0) {
    const packet = JSON.parse(
      JSON.stringify({ tick: road.age, own: ownerState(f, seq, inputAt), ...road.snapshot() }),
    )
    const a = packet.frames[0],
      animation = a[25]
    const frame = {
      key: a[0],
      kind: a[1],
      x: a[3],
      y: a[4],
      face: a[5],
      state: a[6],
      dead: a[8],
      ground: a[26],
      attack: animation ? { move: animation[0], charging: a[6] === 'charge', combo: animation[4] } : null,
    }
    clock.push(packet, new Map([[3, frame]]), at)
    local.accept(frame, packet, clock, road.buildings, at)
    return frame
  }
  return { road, f, local, clock, receive }
}
test('a jump renders before the round trip and does not repeat when acknowledged', () => {
  const { road, local, receive, f } = fixture()
  let frame = receive(0)
  const seq = local.queue(keys.jump, 1)
  assert.equal(local.sample(frame, 11).state, 'air')
  assert(local.sample(frame, 11).y < f.y)
  for (let i = 1; i <= 2; i++) road.tick()
  frame = receive(2 * ms)
  assert(local.sample(frame, 2 * ms + 8).y < f.y - 20)
  road.input(f, keys.jump)
  for (let i = 0; i < 2; i++) road.tick()
  frame = receive(4 * ms, seq, 3)
  assert.equal(local.pending.length, 0)
  assert.equal(local.simulate(4 * ms + 1).jumps, 1)
  road.input(f, 0)
  for (let i = 5; i <= 82; i++) {
    road.tick()
    if (i % 2 === 0) frame = receive(i * ms, seq, 3)
  }
  assert.equal(f.ground, 0)
  assert(Math.abs(local.sample(frame, 82 * ms).y - f.y) < 0.1)
})
test('replaying every directional special agrees with the server including rushes, jumps and retreats', () => {
  for (const k of roster.keys())
    for (const dir of [0, keys.right, keys.down, keys.up]) {
      const { f, road, local, receive } = fixture(k)
      const mask = keys.special | dir
      receive(0)
      local.queue(mask, 0.1)
      road.input(f, mask)
      for (let tick = 1; tick <= 14; tick++) {
        road.tick()
        const projected = local.simulate(tick * ms - 1e-7)
        assert(
          Math.abs(projected.x - f.x) < 0.001 && Math.abs(projected.y - f.y) < 0.001,
          roster[k].name + ' ' + dir + ' tick ' + tick,
        )
        assert.equal(stateOf(projected), stateOf(f))
        assert.equal(projected.ground, f.ground)
      }
    }
})
test('the owner packet preserves charge, jump count, input buffering and hitstop', () => {
  const { road, f, local, receive } = fixture()
  road.input(f, keys.power | keys.up)
  for (let i = 0; i < 10; i++) road.tick()
  let frame = receive(10 * ms, 1, 1)
  const copy = readOwner(frame, ownerState(f))
  assert.equal(copy.attack.charge, f.attack.charge)
  assert.equal(copy.attack.heldBy, keys.power)
  assert.equal(copy.jumps, f.jumps)
  local.queue(0, 10 * ms + 0.5)
  assert.equal(local.sample(frame, 11 * ms).attack.charging, false)
  road.input(f, 0)
  road.tick()
  f.attack = null
  f.stun = 0.6
  f.freeze = 0.07
  f.vx = 1145
  f.vy = -187
  f.ground = -1
  frame = receive(11 * ms, 2, 11)
  assert.equal(local.sample(frame, 13 * ms).state, 'hurt')
  assert.equal(local.sample(frame, 13 * ms).x, f.x)
  assert(local.sample(frame, 21 * ms).x > f.x + 30)
  const stopped = local.sample(frame, 50 * ms)
  assert.equal(local.sample(frame, 200 * ms).x, stopped.x)
  f.dead = 2
  frame = receive(200 * ms)
  assert.equal(local.sample(frame, 201 * ms), frame)
})
test('packet bursts and slow renders do not freeze a running rival or their projectile', () => {
  const clock = new Playback()
  const received = [0, 45, 92, 96, 142, 205, 205, 237, 275, 301, 342, 368, 405]
  let current = 0,
    latest,
    lastX = -1,
    lastShot = -1
  for (let t = 0; t <= 420; t += 42) {
    while (received[current] <= t) {
      const tick = current * 2
      latest = { key: 3, kind: 0, x: tick * 7, y: 5, vx: 420, vy: 0 }
      const shots = [[48, 0, tick * 10, 20, 1, 'special', 500, 0]]
      clock.push({ shots, tick }, new Map([[3, latest]]), received[current++])
    }
    const sample = clock.sample(t)
    const x = remotePose(latest, sample).x
    const sx = drawShots(sample, [])[0][2]
    assert(x >= lastX && sx >= lastShot)
    if (t > 84) assert(x > lastX && sx > lastShot)
    lastX = x
    lastShot = sx
  }
  const later = clock.sample(5000)
  assert(later.ahead <= step * 6 + 1e-8)
})
test('repeated 265 ms bursts keep the local runner responsive, even at cold start', () => {
  const { road, local, receive, f } = fixture()
  let frame
  const acceptBatch = (index) => {
    for (let i = 0; i < 8; i++) {
      road.tick()
      road.tick()
      frame = receive(index * 16 * ms, index ? 1 : 0, index ? 17 : 0)
    }
  }
  acceptBatch(0)
  local.queue(keys.right, 0.2)
  road.input(f, keys.right)
  let x = 0
  for (let i = 1; i <= 68; i++) {
    if (i % 16 === 0) acceptBatch(i / 16)
    const current = local.sample(frame, i * ms).x
    if (i > 10) assert(current > x && current - x < 12, 'unexpected step ' + (current - x) + ' on frame ' + i)
    x = current
  }
  // Prediction is still bounded when the link drops entirely.
  assert.equal(local.sample(frame, 310 * ms).x, local.sample(frame, 510 * ms).x)
})

test('an ordered 2.8 second burst never rewinds or freezes a runner on known terrain', () => {
  const { road, f, local, receive } = fixture()
  f.path = [-1e6, 1e6, 580, 0]
  road.input(f, keys.right)
  let frame = receive(0),
    x = 0
  for (let i = 1; i <= 221; i++) {
    // 84 frames backlogged at 30 Hz, then six packets per render.
    let packets = i >= 170 ? 6 : 0
    while (packets-- && road.age + 2 <= i) {
      road.tick()
      road.tick()
      frame = receive(i * ms)
    }
    const current = local.sample(frame, i * ms).x
    if (i > 10) assert(current > x && current - x < 9, 'step ' + (current - x) + ' at ' + i)
    x = current
  }
  assert(Math.abs(local.offsetX) < 1)
  assert.equal(local.sample(frame, 500 * ms).x, local.sample(frame, 1000 * ms).x)
})
test('during a long network gap, cached movement reacts to new input and server KO wins', () => {
  const { road, f, local, receive } = fixture()
  road.input(f, keys.right)
  let frame = receive(0)
  const prev = local.sample(frame, 70.5 * ms)
  local.queue(keys.left | keys.jump, 71 * ms)
  const jump = local.sample(frame, 105 * ms)
  assert(jump.vx < 0 && jump.y < prev.y)
  road.knockout(f)
  road.tick()
  frame = receive(106 * ms)
  assert(frame.dead)
  assert.equal(local.sample(frame, 107 * ms), frame)
})
test('a server pause that does not drain like a batch resets the clock', () => {
  const clock = new Playback()
  for (let i = 0; i < 100; i++)
    clock.push({ tick: 2 * i, shots: [] }, new Map(), 2 * i * ms + (i < 4 ? 0 : 800))
  assert(Math.abs(clock.now(198 * ms + 800) - 198) < 1)
})
