import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { roster, keys } from '../public/world.js'
import { preview } from '../preview.mjs'
import { Prediction } from '../public/playback.js'
import { readOwner, ownerState } from '../public/movement.js'

function duel(kind, move, distance = 85) {
  const game = new Battle(298174)
  game.populate = () => {}
  game.floor = (x) => [game.map.at(x).path]
  const spawn = (id, fighter, position) =>
    game.add(
      id,
      {
        ...newProfile('Traveler' + id),
        uid: 't' + id,
        fighter,
        position,
      },
      () => {},
    )
  const a = spawn(1, kind, 0)
  const b = spawn(2, 0, distance)
  if (move.endsWith('Air') || move === 'dive')
    for (const p of [a, b]) {
      p.ground = -1
      p.y = 100
      p.jumps = 0
    }
  a.dashCd = 1
  game.start(a, move)
  const hits = []
  for (let i = 0; i < 39; i++) {
    const prev = b.damage
    game.tick()
    if (b.damage > prev)
      hits.push({
        tick: i,
        damage: b.damage,
        vx: b.vx,
        vy: b.vy,
        slow: b.slow,
        selfY: a.vy,
        selfX: a.vx,
        dash: a.dashCd,
      })
  }
  return hits
}

test('Up B takes eight distinct paths with eight kinds of movement', () => {
  const paths = roster.map((f, i) =>
    preview(i, 'rise')
      .slice(0, 24)
      .map(([r]) => r.slice(3, 5)),
  )
  assert.equal(new Set(paths.map((p) => JSON.stringify(p))).size, roster.length)
  assert.equal(new Set(roster.map((f) => f.style.path)).size, 8)
  assert(paths[5].every(([x]) => x <= 25))
  assert(paths[7].at(-1)[0] > 370)
  // Counterweight stays in the same vertical lane until its automatic plunge.
  assert(paths[1].every(([x], i) => x <= 55 && (!i || x >= paths[1][i - 1][0])))
  const fall = preview(1, 'rise')
  assert(fall[34][0][22] > 1000 && fall.at(-1)[0][26] === 0)
  assert(paths[3][5][0] > paths[3][10][0] && paths[3][10][0] < paths[3][16][0])
  for (const [i, path] of paths.entries()) {
    assert(path.at(-1)[1] < path[0][1] - 110, roster[i].name)
  }
})

test('every side and down special has a unique cast even ignoring the name and description', () => {
  for (const slot of ['side', 'low']) {
    const specials = roster.map((f) => f.kit[slot])
    const casts = specials.map(({ name, detail, ...params }) =>
      JSON.stringify(params, Object.keys(params).sort()),
    )
    assert.equal(new Set(casts).size, specials.length)
    assert.equal(new Set(roster.map((f) => f[slot][0])).size, roster.length)
  }
})

test('every new recovery replays from a mid-move snapshot without client drift', () => {
  for (const kind of roster.keys()) {
    const b = new Battle(298174)
    b.populate = () => {}
    const f = b.add(1, { ...newProfile('Echo'), fighter: kind, position: 0 }, () => {})
    b.input(f, keys.left | keys.up | keys.special)
    for (let i = 0; i < 4; i++) b.tick()
    const sim = new Prediction(b.map)
    sim.buildings = []
    const copy = readOwner(
      { key: f.id, kind, face: f.face, ground: f.ground, state: 'rise', attack: { move: 'rise' } },
      JSON.parse(JSON.stringify(ownerState(f))),
    )
    for (let j = 0; j < 28; j++) {
      sim.time = b.time
      sim.update(copy)
      b.tick()
      assert.deepEqual(
        [copy.x, copy.y, copy.vx, copy.vy],
        [f.x, f.y, f.vx, f.vy],
        roster[kind].name + ' tick ' + j,
      )
    }
  }
})

test('every fighter connects at normal spacing with directional ground and air attacks', () => {
  for (const [i, spec] of roster.entries()) {
    for (const move of ['tilt', 'upTilt', 'dashAttack', 'forwardAir', 'backAir']) {
      const hits = duel(i, move, move === 'backAir' ? -85 : 85)
      assert(hits.length, spec.name + ' ' + move)
      assert(hits.length <= 2)
    }
  }
})

test('different forms change spacing, hit count and launches with identical controls', () => {
  const side = (kind) => duel(kind, 'tilt', 88)
  assert(side(1)[0].dash > 0 && Math.abs(side(1)[0].selfX) < 100)
  assert(side(2)[0].tick > side(3)[0].tick)
  assert(side(3)[0].vx < -700)
  assert(side(7)[0].selfY < 0)
  for (const i of [5, 6]) {
    const [first, second] = side(i)
    assert(second.tick > first.tick + 3 && second.damage > first.damage)
  }
  const long = duel(4, 'forwardAir', 230)[0]
  const close = duel(4, 'forwardAir', 85)[0]
  assert(long.damage > close.damage && long.vx > close.vx)
  const swipe = duel(2, 'forwardAir')[0]
  assert(swipe.vy < 0 && swipe.vx > 220)
  assert(duel(7, 'forwardAir')[0].selfY < -600)
})
