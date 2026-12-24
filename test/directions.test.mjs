import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { roster, keys as k } from '../public/world.js'
import { gamepadMask, smashes } from '../public/commands.js'
import { actionFrame, contact, shotTrace, body, intersects } from '../public/motion.js'
import { sequences } from '../public/animation-frames.js'
import { preview } from '../preview.mjs'

function fixture(kind = 0) {
  const road = new Battle(298174)
  road.populate = () => {}
  const spawn = (id, x) =>
    road.add(
      id,
      { ...newProfile('Test' + id), fighter: id === 1 ? kind : 0, position: x, uid: 'p' + id },
      () => {},
    )
  const a = spawn(1, 0)
  const step = (input, ticks = 1) => {
    road.input(a, input)
    while (ticks--) road.tick()
  }
  return { road, a, spawn, step }
}

test('the B button, digital D-pad and analog stick map to all four specials on ground and in air', () => {
  for (const [input, name, button, axes] of [
    [0, 'special', null, [0, 0]],
    [k.right, 'side', 15, [1, 0]],
    [k.left, 'side', 14, [-1, 0]],
    [k.up, 'rise', 12, [0, -1]],
    [k.down, 'low', 13, [0, 1]],
  ]) {
    for (const airborne of [true, false]) {
      for (const mask of [
        gamepadMask({ axes, buttons: { 1: { pressed: true } } }),
        gamepadMask({ axes: [], buttons: { 1: { pressed: true }, [button]: { pressed: true } } }),
      ]) {
        assert.equal(mask, input | k.special)
        const { a, step } = fixture()
        if (airborne) {
          a.ground = -1
          a.y = 340
          a.jumps = 0
        }
        step(mask)
        assert.equal(a.attack.move, name)
        if (input === k.up) assert(a.vy < -700)
        if (input === k.left) assert.equal(a.face, -1)
      }
    }
  }
})
test('up aim never burns a jump, a short buffered chord survives early release and Up B works after neutral B', () => {
  const { a, step, road } = fixture()
  step(k.up, 12)
  assert.equal(a.jumps, 2)
  assert.equal(a.ground, 0)
  step(k.special)
  step(0, 17)
  road.input(a, k.up)
  road.input(a, k.up | k.special)
  road.input(a, 0)
  step(0, 6)
  assert.equal(a.attack.move, 'rise')
  assert(a.vy < 0 && a.specialCd > 0 && a.riseCd > 0)
})
test('flick + attack, held tilt and right-stick releases use the expected charge and heading', () => {
  for (const [dir, light, heavy, rx, ry] of [
    [k.up, 'upTilt', 'upPower', 0, -1],
    [k.down, 'sweep', 'downPower', 0, 1],
    [k.right, 'tilt', 'power', 1, 0],
    [k.left, 'tilt', 'power', -1, 0],
  ]) {
    const { a, step } = fixture()
    step(dir, 9)
    step(dir | k.attack)
    assert.equal(a.attack.move, light)
    for (const input of [dir | k.attack, gamepadMask({ axes: [0, 0, rx, ry], buttons: {} })]) {
      const f = fixture()
      f.step(input, 19)
      assert.equal(f.a.attack.move, heavy)
      assert(f.a.attack.charging && f.a.attack.charge > 0.28)
      assert.equal(actionFrame(f.a).strokes.length, 0)
      f.step(0, 6)
      assert(f.a.attack.fired && !f.a.attack.charging)
      assert(actionFrame(f.a).strokes.length > 0)
    }
  }
  const f = fixture()
  f.step(k.right, 3)
  f.step(0, 2)
  f.step(k.right | k.attack)
  assert.equal(f.a.attack.move, 'dashAttack')
})
test('all eight fighters can use up B with no jumps left and choose all five aerials relative to either facing', () => {
  for (const kind of roster.keys()) {
    for (const face of [-1, 1]) {
      const forwards = face > 0 ? k.right : k.left,
        backwards = face > 0 ? k.left : k.right
      for (const [d, m] of [
        [0, 'aerial'],
        [k.up, 'upAir'],
        [k.down, 'dive'],
        [forwards, 'forwardAir'],
        [backwards, 'backAir'],
        [k.up | k.special, 'rise'],
      ]) {
        const { a, step } = fixture(kind)
        Object.assign(a, { face, ground: -1, y: 295, jumps: 0 })
        step(d & k.special ? d : d | k.attack)
        assert.equal(a.face, face)
        assert.equal(a.attack.move, m)
        if (m === 'rise') assert(a.vy < -700)
      }
    }
  }
})
test('a moving target in front escapes a back air that strikes the rival behind', () => {
  const { a, spawn, road, step } = fixture()
  const front = spawn(2, 85),
    rear = spawn(3, -114)
  for (const f of [a, front, rear]) {
    f.y = 300
    f.ground = -1
  }
  road.input(front, k.left)
  road.input(rear, k.right)
  step(k.left | k.attack)
  step(0, 12)
  assert.equal(front.damage, 0)
  assert(rear.damage > 0 && rear.vx < 0)
  assert(front.x < 85)
})
test('an overhead hit launches upward, and down smash sweeps both sides on different ticks', () => {
  const f = fixture(),
    target = f.spawn(2, 0)
  target.ground = -1
  target.y = f.a.y - 141
  f.step(k.up, 8)
  f.step(k.up | k.attack)
  f.step(0, 9)
  assert(target.damage > 0 && target.vy < 0)
  const g = fixture(1)
  const right = g.spawn(2, 128),
    left = g.spawn(3, -128)
  g.step(k.power | k.down, 18)
  assert(!right.damage && !left.damage)
  g.step(0, 8)
  assert(right.damage > 0 && !left.damage)
  g.step(0, 17)
  assert(left.damage > 0 && left.vx < 0)
})
test('simulation and transmitted action frames agree for each move. No active area in windup or recovery', () => {
  for (const kind of roster.keys()) {
    const variations = new Set()
    for (const move of [
      'attack',
      'tilt',
      'upTilt',
      'sweep',
      'dashAttack',
      'power',
      'downPower',
      'upPower',
      'aerial',
      'forwardAir',
      'backAir',
      'upAir',
      'dive',
      'special',
      'low',
      'rise',
      'side',
    ]) {
      const { a, road } = fixture(kind)
      a.ground = -1
      a.y = 268
      assert(road.start(a, move))
      if (smashes.has(move)) a.mask = k.power
      const key = []
      for (let i = 0; i < 48; i++) {
        if (i === 12) a.mask = 0
        road.tick()
        if (!a.attack) break
        const row = road.snapshot().frames[0]
        const [m, t, delay, duration, combo] = row[25]
        const sent = actionFrame(a, {
          move: m,
          age: t / 60,
          delay: delay / 1000,
          duration: duration / 1000,
          combo,
          detail: row[25][7],
          charge: row[20] / 100,
          charging: row[6] === 'charge',
        })
        const sample = actionFrame(a)
        assert.deepEqual(sample, sent, roster[kind].name + ' ' + move + ' frame ' + i)
        if (!sample.live) assert.equal(sample.strokes.length, 0)
        assert(sample.strokes.flat().every(Number.isFinite))
        key.push(sample.pose + '-' + sample.strokes.map((s) => s.slice(2, 4).map(Math.round)).join('/'))
      }
      variations.add(key.join('|'))
    }
    assert.equal(variations.size, 17, roster[kind].name)
  }
})
test('projectile telegraphs and expired hit windows cannot strike', () => {
  assert.deepEqual(shotTrace('storm', 45, 250, 110, 0), [])
  assert.deepEqual(shotTrace('vortex', null, 500, 0, 2), [])
  assert.deepEqual(shotTrace('well', 158, 440, 0, 9), [])
  assert(intersects([0, 0, 15, 15, 1], [0, 15, 15, 0, 1]))
  assert(!intersects([0, 0, 15, 15, 1], [20, 15, 15, 27, 1]))
  const { a } = fixture()
  const hit = shotTrace('storm', 45, 150, 0, 0)
  assert(contact(hit, a.x, a.y, 1, a))
  assert(!contact(hit, a.x + 125, a.y, 1, a))
  assert(body(a).every(Number.isFinite))
})
test('menu previews run isolated combat and reject unknown moves', () => {
  assert.equal(preview(40, 'attack'), undefined)
  assert.equal(preview(1, 'invented'), undefined)
  for (const k of roster.keys()) {
    const lift = preview(k, 'rise')
    assert(lift.some(([r]) => r[6] === 'rise' && r[22] < 0))
    const b = preview(k, 'special')
    assert(b.some(([r]) => r[6] === 'special'))
    assert(JSON.stringify(b).length < 61000)
  }
})
test('each preview shows the complete jab sequence and enough height to show the dive', () => {
  for (const k of roster.keys()) {
    const jabs = preview(k, 'attack')
      .map(([a]) => a[25]?.[4])
      .filter(Boolean)
    assert.deepEqual([...new Set(jabs)], k === 2 ? [1, 2] : [1, 2, 3], roster[k].name)
    assert(preview(k, 'dive').filter(([a]) => a[6] === 'dive').length >= 12, roster[k].name)
  }
})
test('every fighter has eight extra body poses in the atlas', () => {
  assert.equal(sequences.length, 18)
  assert.equal(sequences.flat(2).length, 288)
  for (const grid of sequences) {
    assert.equal(grid.length, 4)
    for (const row of grid) {
      assert.equal(row.length, 4)
      for (const [x, y, w, h] of row)
        assert(w > 60 && h > 60 && x >= 0 && y >= 0 && x + w <= 1254 && y + h <= 1254)
    }
  }
})
