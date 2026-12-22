import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { actionFrame } from '../public/motion.js'
import { keys as k } from '../public/world.js'
import { gamepadMask } from '../public/commands.js'

function duel(range = 100) {
  const game = new Battle(298174)
  game.populate = () => {}
  game.floor = (x) => [game.map.at(x).path]
  const add = (id, position) =>
    game.add(id, { ...newProfile('Player ' + id), fighter: 0, position }, () => {})
  const hero = add(1, 0),
    rival = add(2, range)
  rival.face = -1
  function input(buttons, ticks = 1) {
    game.input(hero, buttons)
    while (ticks--) game.tick()
  }
  return { game, hero, rival, input, add }
}
test('side tilt waits for the clap. Both palms meet exactly on the live strokes in both directions', () => {
  for (const dir of [-1, 1]) {
    const { hero, rival, input } = duel(dir * 134)
    const direction = dir === 1 ? k.right : k.left
    input(direction, 7)
    input(direction | k.attack, 7)
    const open = actionFrame(hero)
    assert.equal(open.move, 'tilt')
    assert.equal(open.strokes.length, 0)
    assert(open.joints[3] - open.joints[5] > 50)
    assert.equal(rival.damage, 0)
    input(0, 2)
    const hit = actionFrame(hero)
    const [, , x, y, bx, by] = hit.joints
    assert.deepEqual(hit.strokes[0].slice(0, 4), [
      hit.dx + (hit.h / 116) * x,
      (-hit.h / 116) * y,
      hit.dx + (hit.h / 116) * bx,
      (-hit.h / 116) * by,
    ])
    assert(y - by <= 18)
    assert.equal(rival.damage, 16)
    assert(rival.vx * dir > 0)
  }
})
test('a thrown crown hits twice and tracks its moving owner on the way back', () => {
  const { game, hero, rival, input } = duel(230)
  input(k.right | k.special, 1)
  input(0, 26)
  const crown = game.shots[0]
  assert.equal(crown.art.pattern, 'return')
  assert.equal(rival.damage, 9)
  input(k.left, 15)
  assert(hero.x < 0 && crown.vx < 0)
  assert(crown.returning)
  input(0, 20)
  assert.equal(rival.damage, 22)
  assert.equal(game.shots.length, 0)
  assert.equal(hero.sideCd, 0)
})
test('neutral tap fires one bouncing shot. Holding pulls only in front and release launches forward or up', () => {
  const tap = duel(690)
  tap.input(k.special)
  tap.input(0, 32)
  assert.equal(tap.game.shots.length, 1)
  const ball = tap.game.shots[0]
  assert.equal(ball.art.pattern, 'bounce')
  assert(ball.x > 300 && ball.vy < 0)
  for (const aim of [0, k.up]) {
    const { game, hero, rival, input, add } = duel(242)
    const behind = add(3, -105)
    input(k.special, 13)
    assert.deepEqual(
      game.shots.map((s) => s.art.pattern),
      ['bounce', 'intake'],
    )
    assert.equal(game.shots[1].x, hero.x + 82)
    input(k.special | aim, 26)
    assert(rival.x > 95 && rival.x < 115)
    assert.equal(behind.x, -105)
    assert.equal(behind.damage, 0)
    assert.equal(rival.damage, 19)
    input(aim)
    assert.equal(game.shots.length, 1)
    assert.equal(rival.damage, 34)
    assert(aim ? rival.vy < -900 : rival.vx > 500)
  }
})
test('an interrupted vacuum ends without firing and cannot pull through a shield', () => {
  const { hero, rival, input, game } = duel(140)
  game.input(rival, k.shield)
  input(k.special, 25)
  assert(rival.guardTime && !rival.stun && !rival.damage)
  assert(rival.x >= 140)
  game.input(rival, 0)
  input(k.special, 4)
  assert(rival.stun)
  game.hit(rival, hero, 'attack', -1)
  input(k.special)
  assert(!game.shots.some((s) => s.art.pattern === 'intake'))
  assert.equal(rival.damage, 0)
})
test('jetpack is steerable during recovery and holding B gains more height than tapping', () => {
  const fly = (buttons) => {
    const { hero, input } = duel(980)
    input(k.up | k.special)
    input(buttons, 40)
    return hero
  }
  const tap = fly(0),
    left = fly(k.left | k.special),
    right = fly(k.right | k.special)
  assert(left.x < -150 && right.x > 150)
  assert(left.y < tap.y - 140 && right.y === left.y)
  assert.equal(left.jumps, 0)
})
test('Down B stamps without a counter. An airborne stomp drives down and only cracks the floor on landing', () => {
  const ground = duel(120)
  ground.input(k.down | k.special, 10)
  assert(actionFrame(ground.hero).joints[7] > 45)
  assert(!ground.rival.damage)
  ground.input(0, 3)
  assert.equal(ground.rival.damage, 21)
  assert(ground.rival.vy < 0 && !ground.game.shots.length)
  const { hero, rival, input } = duel(120)
  const floor = hero.y
  hero.ground = -1
  hero.y -= 420
  input(k.down | k.special)
  input(0, 14)
  assert(hero.vy > 1100 && hero.y < floor - 180)
  assert.equal(actionFrame(hero).strokes.length, 1)
  assert(!rival.damage)
  for (let n = 0; n < 42 && hero.ground < 0; n++) input(0)
  assert.equal(hero.y, floor)
  assert.equal(actionFrame(hero).strokes.length, 2)
  assert.equal(rival.damage, 21)
})
test('scales can stop one frontal light hit during a slide or a neutral air', () => {
  for (const move of ['dashAttack', 'aerial']) {
    const { hero, rival, game } = duel()
    game.start(hero, move)
    game.hit(rival, hero, 'attack', -1)
    assert(hero.attack.armored && !hero.damage)
    game.hit(rival, hero, 'attack', -1)
    assert(hero.damage > 0)
    const other = duel(-82)
    other.game.start(other.hero, move)
    other.game.hit(other.rival, other.hero, 'attack', 1)
    assert(other.hero.damage > 0)
  }
})
test('Shield blocks immediately, rolls on a tap and gives way to a directed grab', () => {
  const pad = (i) => gamepadMask({ axes: [], buttons: { [i]: { pressed: true } } })
  assert.equal(pad(4), k.shield)
  assert.equal(pad(5), k.shield)
  assert.equal(pad(6), k.grab)
  const block = duel()
  block.input(k.shield, 5)
  block.game.hit(block.rival, block.hero, 'tilt', -1)
  assert(!block.hero.damage && block.hero.guardTime)
  block.input(k.shield | k.left)
  assert(block.hero.dash && block.hero.vx < 0)
  for (const button of [k.grab, k.shield | k.attack]) {
    const { hero, rival, game, input } = duel(74)
    game.input(rival, k.shield)
    input(k.shield, 5)
    input(button, 9)
    assert(rival.carried && !hero.guardTime && !rival.guardTime)
    input(k.up, 18)
    assert(!rival.carried && rival.vy < -600)
  }
  const air = duel()
  air.input(k.jump, 8)
  air.input(k.shield)
  assert(air.hero.dash > 0 && !air.hero.guardTime)
})
