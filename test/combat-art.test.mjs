import test from 'node:test'
import assert from 'node:assert/strict'
import { fighterSprite, restFrame, travelJoints } from '../public/fighter-art.js'
import {
  clearLabelY,
  contactPoint,
  hitDirection,
  previewContact,
  unpackAttack,
} from '../public/combat-art.js'
import { preview } from '../preview.mjs'
import { roster } from '../public/world.js'

test('Idle breathing keeps both feet planted and eight distinct silhouettes lead into eight different strides', () => {
  const rest = new Set(),
    strides = new Set()
  for (const k of roster.keys()) {
    const poses = Array.from({ length: 12 }, (_, i) => travelJoints(k, 'idle', i))
    rest.add(poses[0].join())
    assert(new Set(poses.map((p) => p[1])).size >= 4)
    for (const p of poses) assert.deepEqual(p.slice(6), poses[0].slice(6))
    const cycle = Array.from({ length: 12 }, (_, i) => travelJoints(k, 'run', i))
    assert(cycle.every((p) => p.length === 10 && p.every(Number.isFinite)))
    strides.add(JSON.stringify(cycle))
    const phases = Array.from({ length: 600 }, (_, i) => restFrame(k, i * 16, 8))
    assert.equal(new Set(phases).size, 12)
  }
  assert.equal(rest.size, 8)
  assert.equal(strides.size, 8)
})

test('Animated art preserves the foot origin, reuses a pose and makes room above a raised sword', (t) => {
  let depth = 0
  const check = (...args) => assert(args.every(Number.isFinite))
  const ctx = {
    save() {
      depth++
    },
    restore() {
      assert(depth-- > 0)
    },
    beginPath() {},
    closePath() {},
    stroke() {},
    fill() {},
    translate: check,
    rotate: check,
    scale: check,
    lineTo: check,
    fillRect: check,
  }
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) }
  t.after(() => delete globalThis.document)
  for (const k of roster.keys()) {
    for (const pose of ['idle', 'air', 'guard', 'evade', 'run', 'reel']) {
      const frame = fighterSprite(k, pose, 1)
      assert.equal(frame, fighterSprite(k, pose, 1))
      assert.equal(frame.rigHeight, 116)
      assert(frame.baseline >= frame.rigHeight && frame.height > frame.baseline)
      assert.equal(depth, 0)
    }
    assert.notEqual(fighterSprite(k, 'idle', 0), fighterSprite(k, 'idle', 1))
  }
  assert(fighterSprite(1, 'guard').baseline > 138)
})

test('A high clap and low kick spark at different heights. Mirroring the strike mirrors its contact point', () => {
  const strike = (move, k, face) => {
    const rows = preview(k, move, true)
    const [source, , target] = rows.find(([, , victim]) => victim[7] > 0)
    const f = {
      kind: k,
      key: 1,
      skin: -1,
      x: source[3] * face,
      y: source[4],
      face,
      ground: source[26],
      attack: unpackAttack(source[25], source[6], source[20]),
    }
    const [x, y] = contactPoint(f, target[3] * face, target[4] - 52, face)
    return [x, y - target[4]]
  }
  for (const [move, k] of [
    ['tilt', 0],
    ['sweep', 7],
  ]) {
    const [x, y] = strike(move, k, 1)
    assert.deepEqual(strike(move, k, -1), [-x, y])
  }
  assert(strike('tilt', 0, 1)[1] < strike('sweep', 7, 1)[1])
  assert.equal(hitDirection(0, -730, 1), -Math.PI / 2)
  assert.equal(hitDirection(0, 730, -1), Math.PI / 2)
})

test('Frame stepping reconstructs a spark only on contact, then drops it when rewound or expired', () => {
  const rows = preview(3, 'forwardAir', true)
  const positions = []
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore() {},
    translate: (x, y) => positions.push([x, y]),
    rotate() {},
    scale() {},
    beginPath() {},
    arc() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    closePath() {},
    fill() {},
  }
  const start = rows.findIndex(([, , victim]) => victim[7] > 0)
  previewContact(ctx, rows, start - 1, 3)
  assert.equal(positions.length, 0)
  previewContact(ctx, rows, start, 3)
  previewContact(ctx, rows, rows.length - 1, 3)
  previewContact(ctx, rows, start, 3)
  assert.equal(positions.length, 2)
  assert.deepEqual(positions[0], positions[1])
})

test('Labels clear an airborne fighter and an existing nameplate without moving an unrelated label', () => {
  const occupied = [
    { x: 10, w: 120, top: 240, bottom: 268 },
    { x: 50, w: 90, top: 280, bottom: 412 },
  ]
  assert.equal(clearLabelY(0, 374, 126, 1, occupied), 220)
  assert.equal(clearLabelY(600, 374, 126, 1, occupied), 374)
  assert.equal(clearLabelY(0, 180, 126, 1, occupied), 180)
})
