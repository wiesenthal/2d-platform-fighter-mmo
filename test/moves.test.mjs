import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { keys as k, roster } from '../public/world.js'

function fight(kind, range) {
  const b = new Battle(298174)
  const make = (id, name, fighter, x) =>
    b.add(id, { ...newProfile(name), position: x, fighter, uid: String(id) }, () => {})
  const a = make(1, 'Ash', kind, 0),
    t = make(2, 'Tern', 0, range)
  for (const f of b.fighters.values()) if (f.bot) f.dead = 20
  const ticks = (n) => {
    while (n--) b.tick()
  }
  return {
    a,
    b,
    t,
    ticks,
    press: (mask, n = 1) => {
      b.input(a, mask)
      ticks(n)
    },
  }
}

test('charge lasts while held and increases hit power on release', () => {
  const results = []
  for (const ticks of [1, 47]) {
    const { a, press, t, b } = fight(0, 140)
    press(k.power, ticks)
    assert.equal(b.snapshot().frames[0][6], 'charge')
    assert.equal(t.damage, 0)
    press(0, 10)
    results.push(t.damage)
    assert.equal(a.profile.damage, t.damage)
  }
  assert(results[1] > results[0] + 15)
})
test('a timed parry stops melee and reflects a wisp back at its owner', () => {
  for (const move of [k.attack, k.special]) {
    const { a, b, t, press } = fight(0, 103)
    b.input(t, k.down | k.dash)
    press(move, 11)
    assert.equal(t.damage, 0)
    assert(b.events.some((e) => e[0] === 'parry'))
    if (move === k.attack) assert(a.stun > 0)
    else assert.equal(a.damage, 19)
  }
})
test('side inputs can toss behind, spring into the air, step into a sweep or stop at the first rival', () => {
  for (const kind of [2, 3, 4, 7]) {
    const { a, b, t, press } = fight(kind, kind === 4 ? 290 : 140)
    press(k.right, 2)
    press(k.right | k.special, kind === 4 ? 20 : 15)
    if (kind === 2) press(0, 23)
    assert(t.damage > 0, roster[kind].name)
    if (kind === 2) assert(a.x > t.x && t.vx < 0)
    if (kind === 3) assert(a.vy < -300 && a.jumps > 0)
    if (kind === 4) assert(a.x > 85 && !b.shots.length)
    if (kind === 7) assert(a.x < t.x && a.ground < 0 && t.damage === 13)
  }
})
test('down specials connect as guards, landing waves, melee or a delayed mine', () => {
  for (const [kind, shape] of [
    'stomp',
    'riposte',
    'wave',
    'orbit',
    'chop',
    'skid',
    'trap',
    'rebound',
  ].entries()) {
    const { a, b, t, press } = fight(kind, 100)
    let seen = false
    for (let tick = 0; tick < 80; tick++) {
      if (shape === 'riposte' && tick === 3) {
        t.face = -1
        b.input(t, k.attack)
      }
      if (shape === 'riposte' && tick === 4) b.input(t, 0)
      press(tick < 8 ? k.down | k.special : 0)
      if (roster[kind].kit.low.melee)
        seen ||= a.attack?.move === 'low' && a.attack.fired && roster[kind].kit.low.pattern === shape
      else seen ||= b.shots.some((s) => s.art?.pattern === shape)
    }
    assert(seen, roster[kind].name)
    assert(t.damage > 0, roster[kind].name)
  }
})
test('aerial kick recharges recovery, while an airborne shell links into a pop', () => {
  for (const kind of [3, 2]) {
    const { a, t, press } = fight(kind, 80)
    a.ground = t.ground = -1
    a.y = t.y = 370
    a.riseCd = 0.7
    press(k.attack, 9)
    assert(t.damage > 0)
    if (kind === 2) {
      assert(t.vy < 220)
      press(0, 22)
      assert(t.damage === 16 && t.vy < -400)
    }
    if (kind === 3) assert(a.riseCd === 0 && a.vy < 0)
  }
})
test('a held combo links every punch without looping', () => {
  for (const kind of roster.keys()) {
    const { b, t, press } = fight(kind, 91)
    press(k.attack, 48)
    const chain = b.events.filter((e) => e[0] === 'combo').at(-1)
    assert.equal(chain?.[2], kind === 2 ? 2 : 3, 'fighter ' + kind)
    assert.equal(chain[3], t.damage)
  }
})
test('a connected attack can cancel into a recovery before the next jab', () => {
  const { a, press, b } = fight(0, 60)
  press(k.attack, 4)
  assert(a.lock > 0)
  press(k.rise, 5)
  assert.equal(a.attack.move, 'rise')
  assert(b.events.some((e) => e[0] === 'combo'))
})
