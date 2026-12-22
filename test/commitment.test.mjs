import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, roster } from '../public/world.js'
import { airFrames, landingFrames } from '../public/commands.js'
import { preview } from '../preview.mjs'
import { actionFrame } from '../public/motion.js'

function scene(kind = 0, range = 980) {
  const game = new Battle(298174)
  game.populate = () => {}
  game.floor = (x) => [game.map.at(x).path]
  const add = (id, position, fighter) =>
    game.add(id, { ...newProfile('F' + id), fighter, position }, () => {})
  const hero = add(1, 0, kind),
    enemy = add(2, range, 0)
  function play(mask, count = 1) {
    game.input(hero, mask)
    while (count--) game.tick()
  }
  function air(h = 740) {
    hero.ground = -1
    hero.y -= h
    hero.vy = 0
  }
  const swings = () => game.events.filter((e) => e[0] === 'swing' && e[1] === hero.id).map((e) => e[2])
  return { game, hero, enemy, play, air, swings }
}

test('holding attack never repeats an aerial, tilt or smash, or starts jabs on landing', () => {
  for (const i of roster.keys()) {
    const jump = scene(i)
    jump.air()
    jump.play(k.attack, 108)
    assert.deepEqual(jump.swings(), ['aerial'], roster[i].name)
    const tilt = scene(i)
    tilt.play(k.right, 9)
    tilt.play(k.right | k.attack, 84)
    assert.deepEqual(tilt.swings(), ['tilt'])
    const smash = scene(i)
    smash.play(k.up | k.attack, 135)
    assert.deepEqual(smash.swings(), ['upPower'])
    const ground = scene(i)
    ground.play(k.attack, 147)
    assert.deepEqual(ground.swings(), ['attack', 'attack', 'attack'])
  }
})
test('aerial hit windows and landing recovery belong to the move. Landing early or late cancels safely', () => {
  for (const i of roster.keys()) {
    for (const [move, [start, active, recovery, landing]] of Object.entries(airFrames[i])) {
      const { hero, game, air, play } = scene(i)
      const floor = hero.y
      air()
      game.start(hero, move)
      assert.equal(Math.round(hero.lock * 60), start + active + recovery)
      for (const [n, live] of [
        [start - 1, false],
        [start, true],
        [start + active - 1, true],
        [start + active, false],
      ]) {
        hero.attack.age = n / 60
        assert.equal(actionFrame(hero).live, live, roster[i].name + ' ' + move + ' tick ' + n)
      }
      assert.equal(landingFrames(i, move, 1 / 60), 3)
      assert.equal(landingFrames(i, move, (start + active + recovery - 2) / 60), 3)
      hero.attack.age = start / 60
      hero.y = floor - 1
      hero.vy = 480
      play(0)
      assert.equal(hero.attack, null)
      assert.equal(Math.round(hero.lock * 60), landing)
    }
  }
})
test('on hit, aerials retain their own recovery. Landing switches to the move’s landing timer', () => {
  for (const i of roster.keys())
    for (const [move, [start, active, recovery, land]] of Object.entries(airFrames[i])) {
      const name = roster[i].name + ' ' + move
      const rows = preview(i, move, true)
      const impact = rows.find(([, , rival]) => rival[7] > 0)
      assert(impact, name)
      const attack = impact[0][25],
        remaining = impact[3]
      assert(attack, name)
      assert(remaining >= start + active + recovery - attack[1], name + ' cut recovery on contact')
      for (const [hero, , , locked, landing] of rows) {
        if (landing) assert(landing <= land && landing === locked && hero[26] >= 0, name)
      }
      assert(!rows.at(-1)[3], name + ' still locked at end of preview')
    }
})
test('mashing cannot cancel an active aerial. One press near the end queues one new attack', () => {
  const { air, play, hero, swings } = scene()
  air(1550)
  play(k.attack, 3)
  for (let i = 0; i < 9; i++) {
    play(0)
    play(k.attack)
  }
  play(0, 12)
  assert.deepEqual(swings(), ['aerial'])
  play(k.attack)
  play(0, 18)
  assert.deepEqual(swings(), ['aerial', 'aerial'])
  assert(hero.y < 575)
})
test('belly bump hits in front and gives a weaker late contact. A down kick follows a normal fall', () => {
  const first = scene(0, 85),
    late = scene(0, 320),
    back = scene(0, -85)
  for (const s of [first, late, back]) {
    s.air()
    s.enemy.ground = -1
    s.enemy.y = s.hero.y
    s.play(k.attack, 17)
  }
  assert(first.enemy.damage > 0)
  assert.equal(back.enemy.damage, 0)
  late.enemy.x = late.hero.x + 75
  late.play(0)
  assert(late.enemy.damage > 0 && late.enemy.damage < first.enemy.damage)
  const kick = scene(),
    idle = scene()
  kick.air()
  idle.air()
  for (let i = 0; i < 31; i++) {
    kick.play(k.attack | k.down)
    idle.play(0)
    assert.deepEqual([kick.hero.y, kick.hero.vy], [idle.hero.y, idle.hero.vy])
  }
})
test('repeating a connecting tilt loses power and changing attacks restores it', () => {
  const { hero, game, enemy } = scene()
  const hit = (move) => {
    const before = enemy.damage
    game.start(hero, move)
    game.hit(hero, enemy, move, 1)
    return enemy.damage - before
  }
  const full = hit('tilt')
  assert(hit('tilt') < full)
  hit('upTilt')
  assert.equal(hit('tilt'), full)
})
test('Mike adds vents by charging. Turtle Lord steers fire after ignition. Sexa can continue a hit upstairs once', () => {
  const count = (ticks) => {
    const s = scene(1)
    s.play(k.special, ticks)
    s.play(0, 8)
    return s.game.shots.filter((q) => q.art.pattern === 'kiln').length
  }
  assert(count(29) > count(13))
  for (const [button, sign] of [
    [k.up, -1],
    [k.down, 1],
  ]) {
    const s = scene(2)
    s.play(k.special, 10)
    s.play(k.special | button, 13)
    assert(s.game.shots.some((q) => q.art.pattern === 'ember' && sign * q.vy > 230))
  }
  const dancer = scene(3, 42)
  dancer.play(k.rise, 5)
  assert(dancer.hero.waltzUsed && !dancer.hero.riseCd)
})
test('Archera vaults on a high target, Troll breaks a guard, Robutt reflects a shot, Captain Man lifts off a hit', () => {
  const archer = scene(4, 25)
  archer.enemy.ground = -1
  archer.enemy.y -= 119
  archer.play(k.rise)
  assert(archer.enemy.damage && archer.hero.vy < -1200)
  const rock = scene(5, 123)
  rock.game.input(rock.enemy, k.shield)
  rock.play(k.special, 51)
  assert(rock.enemy.damage > 0 && !rock.enemy.guardTime)
  const robot = scene(6, 261)
  robot.enemy.face = -1
  robot.game.input(robot.enemy, k.special)
  robot.play(k.special | k.right)
  robot.game.input(robot.enemy, 0)
  robot.play(0, 20)
  assert(robot.game.shots.some((x) => x.reflected && x.owner === robot.hero.id))
  assert.equal(robot.hero.damage, 0)
  const captain = scene(7, 210)
  captain.play(k.special | k.right, 6)
  assert(captain.hero.vy < 0 && captain.hero.ground < 0)
})
