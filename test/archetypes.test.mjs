import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, roster } from '../public/world.js'
import { actionFrame } from '../public/motion.js'
import { actionJoints } from '../public/fighter-art.js'
import { ownerState, readOwner } from '../public/movement.js'
import { Prediction } from '../public/playback.js'
import { preview } from '../preview.mjs'

function fight(kind, distance = 100) {
  const game = new Battle(298174)
  game.populate = () => {}
  game.floor = (x) => [game.map.at(x).path]
  const add = (id, kind, x) => game.add(id, { ...newProfile('F' + id), fighter: kind, position: x }, () => {})
  const a = add(1, kind, 0)
  const target = add(2, 0, distance)
  target.face = -1
  const step = (n = 1) => {
    while (n--) game.tick()
  }
  const play = (mask, n = 1) => {
    game.input(a, mask)
    step(n)
  }
  return { game, a, target, step, play }
}
test('each charged neutral has a separate result and still connects in the move viewer', () => {
  for (const [i, spec] of roster.entries()) {
    const taps = preview(i, 'special', true)
    const draws = preview(i, 'held', true)
    const patterns = (seq) => [...new Set(seq.flatMap(([, shots]) => shots.map((s) => s[5])))].sort()
    assert(draws.at(-1)[2][7] > 0, spec.name)
    assert(
      draws.some(([a]) => a[20] === 100),
      spec.name,
    )
    if (i === 4) assert(draws.at(-1)[2][7] > taps.at(-1)[2][7])
    else if (i === 7) assert(draws.at(-1)[0][3] > taps.at(-1)[0][3])
    else if (i === 3) assert(draws.at(-1)[0][3] < 0)
    else assert.notDeepEqual(patterns(draws), patterns(taps), spec.name)
  }
})
test('aiming a drawn bolt is different from starting the recovery input', () => {
  for (const sign of [-1, 1]) {
    const { game, play } = fight(4, 890)
    play(k.special, 21)
    assert.equal(game.shots.length, 0)
    play(k.special | (sign < 0 ? k.up : k.down), 44)
    assert(sign * game.shots[0].vy > 760)
  }
})
test('a timed low stance retaliates or changes sides depending on the fighter', () => {
  for (const kind of [1, 3]) {
    const { game, a, target, play } = fight(kind)
    a.sideCd = 0.85
    play(k.down | k.special)
    game.input(target, k.attack)
    play(0)
    game.input(target, 0)
    play(0, 15)
    assert.equal(a.damage, 0)
    if (kind === 1) assert.equal(target.damage, 23)
    else assert(a.x > target.x && target.slow > 1)
  }
  const { game, a, target, play } = fight(0, -100)
  play(k.down | k.special)
  game.hit(target, a, 'attack', 1)
  assert(a.damage > 0, 'exposed back')
})
test('shell landing creates the waves, a planted chop waits, and low rushes change direction', () => {
  const crash = fight(2)
  crash.play(k.down | k.special)
  crash.play(0, 7)
  assert(crash.a.ground < 0 && !crash.game.shots.length)
  assert.equal(crash.target.damage, 5)
  crash.play(0, 10)
  assert(crash.a.ground < 0 && !crash.game.shots.length && crash.target.damage === 23)
  crash.play(0, 8)
  assert(crash.a.ground === 0 && crash.game.shots.length === 2)
  const tree = fight(4, 212)
  tree.play(k.down | k.special)
  tree.play(0, 36)
  assert(!tree.a.x && !tree.target.damage)
  tree.play(0, 15)
  assert(tree.target.damage > 25)
  const skid = fight(5, 900),
    spring = fight(7, 900)
  for (const f of [skid, spring]) {
    f.play(k.down | k.special)
    f.play(0, 6)
  }
  assert(spring.a.x < 0 && skid.a.x === 0)
  for (const f of [skid, spring]) f.play(0, 12)
  assert(skid.a.x > 100 && spring.a.x > 20)
})
test('recovery changes with input, contact or terrain', () => {
  const y = (kind, hold) => {
    const { a, play } = fight(kind, 990)
    play(k.up | k.special)
    play(hold, 42)
    return a.y
  }
  assert(y(6, k.up | k.special) < y(6, 0) - 80)
  assert(y(1, k.down) > y(1, 0) + 85)
  const { game, a, play } = fight(4, 990)
  game.floor = () => [[-80, 245, 174, 2]]
  play(k.rise)
  assert(a.vy < -1220)
  for (const i of [3, 5, 7]) {
    const { a, target, play } = fight(i, 42)
    a.sideCd = a.dashCd = 0.85
    play(k.rise)
    play(0, 4)
    assert(target.damage > 0)
    if (i === 3) assert.equal(a.sideCd, 0)
    if (i === 5) assert(target.vy > 0 || target.ground >= 0)
    if (i === 7) assert.equal(a.dashCd, 0)
  }
})
test('snapshots can resume every fighter during a neutral hold and follow the same trajectory', () => {
  for (const [kind, spec] of roster.entries()) {
    const { a, game, play } = fight(kind, 1800)
    play(k.special, 11)
    const p = new Prediction(game.map)
    p.buildings = []
    p.floor = game.floor
    const f = readOwner(
      { key: a.id, kind, face: a.face, ground: a.ground, attack: { move: 'special', charging: true } },
      JSON.parse(JSON.stringify(ownerState(a))),
    )
    for (let i = 0; i < 46; i++) {
      const mask = i > 38 ? 0 : k.special
      p.input(f, mask)
      p.update(f)
      play(mask)
      assert.deepEqual([f.x, f.y, f.vx, f.vy], [a.x, a.y, a.vx, a.vy], spec.name + ' ' + i)
    }
  }
})
test('all six special inputs, three swing directions and eleven ground and air commands produce visible poses', () => {
  for (const i of roster.keys()) {
    const routes = new Set()
    for (const name of [
      'special',
      'held',
      'side',
      'low',
      'rise',
      'follow',
      'power',
      'upPower',
      'downPower',
      'grab',
      'attack',
      'tilt',
      'upTilt',
      'sweep',
      'dashAttack',
      'aerial',
      'forwardAir',
      'backAir',
      'upAir',
      'dive',
    ]) {
      const frames = preview(i, name, true)
      const samples = []
      for (const [a] of frames) {
        const anim = a[25]
        if (!anim) continue
        const s = actionFrame(
          { kind: i, id: 1, x: a[3], y: a[4], ground: a[26], face: a[5] },
          {
            move: anim[0],
            age: anim[1] / 60,
            delay: anim[2] / 1000,
            duration: anim[3] / 1000,
            combo: anim[4],
            detail: anim[7],
            charging: a[6] === 'charge',
            charge: a[20] / 100,
          },
        )
        const joints = actionJoints(i, s)
        assert(joints.length === 10 && joints.every(Number.isFinite))
        samples.push(joints.join(','))
      }
      assert(new Set(samples).size > 2, roster[i].name + ' ' + name)
      routes.add(samples.join('/'))
    }
    assert.equal(routes.size, 20, roster[i].name)
  }
})

test('a grab breaks guard and reads all four directions after contact for all eight fighters', () => {
  for (const kind of roster.keys()) {
    for (const dir of [k.right, k.left, k.up, k.down]) {
      const { game, a, target, play } = fight(kind, 77)
      game.input(target, k.down | k.dash)
      play(0, 14)
      assert(target.guardTime && !target.parry)
      play(k.attack | k.dash)
      play(0, 9)
      assert(target.carried && !target.damage)
      play(dir, 8)
      play(0, 6)
      assert(target.damage && !target.carried)
      if (dir === k.left) assert(target.vx < 0 && target.x < a.x)
      if (dir === k.right) assert(target.vx > 0 && target.x > a.x)
      if (dir === k.up) assert(target.vy < -500)
      if (dir === k.down)
        assert(target.stun > 0.2 && (kind === 4 ? target.vx > 240 : Math.abs(target.vx) < 200))
    }
    const miss = fight(kind, 290)
    miss.play(k.attack | k.dash)
    miss.play(0, 41)
    assert(!miss.target.carried && !miss.target.damage && !miss.a.attack)
  }
})
test('a held parry becomes a short guard, can be broken with a charged smash and ends on release', () => {
  for (const charge of [false, true]) {
    const { game, a, target, play } = fight(1)
    play(k.down | k.dash, 16)
    assert(!a.parry && a.guardTime)
    game.hit(target, a, 'attack', -1)
    assert(!a.damage)
    if (charge) game.hit(target, a, 'power', -1, 0.85)
    else {
      play(0)
      game.hit(target, a, 'attack', -1)
    }
    assert(a.damage > 0 && !a.guardTime)
  }
})

test('all twenty-five menu entries run against a live practice target for every fighter', async () => {
  const { moveRows } = await import('../public/disciplines.js')
  const { moves } = await import('../preview.mjs')
  assert.equal(moves.size, 25)
  for (const [i, spec] of roster.entries()) {
    const rows = Object.values(moveRows(spec)).flat()
    assert.deepEqual(new Set(rows.map((r) => r[3])), moves)
    for (const [, name, detail, m] of rows) {
      assert(name && detail)
      const seq = preview(i, m, true)
      assert(seq.at(-1)[2][7] > 0, spec.name + ' ' + m)
    }
  }
})
