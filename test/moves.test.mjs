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
test('side inputs cause a pass-through, pull, blink and returning blade', () => {
  for (const kind of [0, 1, 2, 3]) {
    const { a, t, b, press } = fight(kind, kind === 1 ? 290 : 140)
    press(k.right, 2)
    press(k.right | k.special, 14)
    assert(t.damage > 0)
    if (kind === 0) assert(a.x > t.x && a.specialCd < 0.53)
    if (kind === 1) {
      assert(t.vx < 0)
      press(0, 11)
      assert(Math.abs(a.x - t.x) < 110)
    }
    if (kind === 2) assert(a.x > 270 && t.slow > 0 && t.damage === 15)
    if (kind === 3) {
      press(0, 21)
      assert(b.shots.some((s) => s.returning && s.vx < 0))
    }
  }
})
test('all four down specials create distinct hazards and hit in live combat', () => {
  for (const [kind, shape] of ['mine', 'quake', 'vortex', 'rain'].entries()) {
    const { b, t, press } = fight(kind, 135)
    press(k.down | k.special, 10)
    assert(b.shots.some((s) => s.type === shape))
    press(0, 72)
    assert(t.damage > 0, shape)
  }
})
test('aerial kick recharges recovery, while an airborne hammer spikes downward', () => {
  for (const kind of [3, 1]) {
    const { a, t, press } = fight(kind, 80)
    a.ground = t.ground = -1
    a.y = t.y = 370
    a.riseCd = 0.7
    press(k.attack, 9)
    assert(t.damage > 0)
    if (kind === 1) assert(t.vy > 1000)
    if (kind === 3) assert(a.riseCd === 0 && a.vy < 0)
  }
})
test('a held combo links three strikes for every fighter', () => {
  for (const kind of roster.keys()) {
    const { b, t, press } = fight(kind, 91)
    press(k.attack, 48)
    const chain = b.events.filter((e) => e[0] === 'combo').at(-1)
    assert.equal(chain?.[2], 3, 'fighter ' + kind)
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
