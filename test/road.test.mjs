import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile, claim, witness } from '../battle.mjs'
import { Landscape, keys, bossGoal, quests } from '../public/world.js'
import { gather, trade, craft, demolish } from '../economy.mjs'

function fixture() {
  const b = new Battle(4144)
  const p = newProfile('Moss')
  p.uid = 'own'
  const f = b.add(1, p, () => {})
  return { b, p, f }
}
function ticks(b, n) {
  for (let i = 0; i < n; i++) b.tick()
}
function move(f, x, y) {
  Object.assign(f, { x, y, vx: 0, vy: 0, ground: 0 })
}
test('terrain is reproducible from either direction, including far negative coordinates', () => {
  const a = new Landscape(1),
    b = new Landscape(1),
    c = new Landscape(2)
  for (let i = -40; i <= 40; i++) {
    const region = a.get(i)
    assert.deepEqual(region, b.at(i * 1080))
    assert.equal(region.platforms[0][0], i * 1080 - 540)
    assert(region.b - region.a >= 850)
    assert(new Set(region.residents.map((f) => f.level)).size === region.residents.length)
    for (const npc of region.residents)
      assert(region.platforms.some(([l, r, y]) => npc.home >= l && npc.home <= r && npc.homeY === y))
  }
  assert.notDeepEqual(a.nearby(12000), c.nearby(12000))
})
test('a stationary new player is hittable without accepting combat', () => {
  const { b, f } = fixture()
  const second = b.add(2, newProfile('Rain'), () => {})
  b.input(second, keys.special)
  ticks(b, 1)
  b.input(second, 0)
  ticks(b, 25)
  assert.equal(f.damage, 19)
  assert.equal(f.lastHit, 2)
  assert(f.vx > 0)
  assert.equal(second.profile.damage, 19)
})
test('town trade does not protect a player or a villager from a strike', () => {
  const { b, p, f } = fixture()
  const g = b.add(2, newProfile('Lane'), () => {})
  const town = b.map.get(-1)
  const stall = town.nodes.find((n) => n.type === 'shop')
  move(f, stall.x, stall.y)
  move(g, stall.x - 74, stall.y)
  p.coins = 10
  trade(b, f, 'ore', true)
  assert.equal(p.bag.ore, 1)
  b.input(g, keys.attack)
  ticks(b, 9)
  assert.equal(f.lastHit, g.id)
  assert([...b.fighters.values()].some((n) => n.bot && n.lastHit === g.id))
})
test('running past the old viewport keeps the same fighter, damage and trajectory', () => {
  const { b, f } = fixture()
  f.damage = 51
  b.input(f, keys.right)
  ticks(b, 118)
  assert(f.x > 720)
  assert.equal(f.damage, 51)
  assert.equal(b.map.at(f.x).i, 1)
  assert.equal(f.dead, 0)
})
test('two jumps and a recovery can reach a raised platform', () => {
  const { b, f } = fixture()
  b.input(f, keys.jump)
  ticks(b, 23)
  b.input(f, 0)
  ticks(b, 1)
  const y = f.y
  b.input(f, keys.jump)
  ticks(b, 12)
  assert(f.y < y)
  assert.equal(f.jumps, 0)
  b.input(f, keys.rise)
  ticks(b, 4)
  assert(f.riseCd > 0)
  assert.equal(f.attack.move, 'rise')
})
test('damage increases launch velocity and a heavy finisher rewards a knockout', () => {
  const { b, p, f } = fixture()
  const wild = [...b.fighters.values()].find((v) => v.beast && !v.boss)
  b.hit(f, wild, 'attack', 1)
  const vx = wild.vx
  wild.damage = 119
  f.combo = 3
  b.hit(f, wild, 'attack', 1)
  assert(wild.vx > vx)
  ticks(b, 62)
  assert.equal(p.kos, 1)
  assert.equal(p.bag.ash, 1)
  assert.equal(p.coins, 18)
})
test('shared resources, crafting, construction, ownership and camp return', () => {
  const { b, p, f } = fixture()
  witness(p, b.fighters.get(-1))
  assert(claim(p))
  const tree = b.map.at(0).nodes.find((n) => n.type === 'wood')
  assert.match(gather(b, f, tree.id), /closer/)
  move(f, tree.x, tree.y)
  gather(b, f, tree.id)
  gather(b, f, tree.id)
  assert.equal(p.bag.wood, 3)
  assert(claim(p))
  assert.equal(p.quest, 2)
  craft(b, f, 'camp')
  assert.equal(p.camp, tree.x)
  assert(claim(p))
  assert.equal(p.level, 2)
  const g = b.add(2, newProfile('Ash'), () => {})
  move(g, tree.x, tree.y)
  demolish(b, g, b.buildings[0].id)
  assert.equal(b.buildings.length, 1)
  move(f, 800, 950)
  b.knockout(f)
  ticks(b, 95)
  assert.equal(f.x, tree.x)
  move(f, 150, 580)
  Object.assign(p.bag, { wood: 3, ore: 1, herb: 2 })
  craft(b, f, 'lookout')
  assert.equal(b.floor(f.x, 415)[0][2], 415)
  craft(b, f, 'tonic')
  assert.equal(p.bag.tonic, 2)
  f.damage = 67
  craft(b, f, 'drink')
  assert.equal(f.damage, 27)
})
test('boss rewards all contributors, including the first hitter', () => {
  const { b, p, f } = fixture()
  const g = b.add(2, newProfile('Vale'), () => {})
  const boss = [...b.fighters.values()].find((a) => a.boss)
  b.hit(f, boss, 'attack', 1)
  boss.damage = bossGoal(boss.level) - 5
  b.hit(g, boss, 'attack', 1)
  ticks(b, 12)
  assert(!boss.dead && !p.bosses)
  b.hit(g, boss, 'power', 1, 1)
  ticks(b, 60)
  assert.equal(p.bosses, 1)
  assert.equal(g.profile.bosses, 1)
  assert.equal(g.profile.bag.ash, 3)
})
test('both story endings are preserved and continue into repeatable quests', () => {
  for (const choice of ['ring', 'carry']) {
    const p = newProfile('Grain')
    p.quest = quests.findIndex((q) => q.type === 'choice')
    assert(!claim(p))
    assert(claim(p, choice))
    const next = p.quest
    for (let k = 0; k < 4; k++) {
      p.progress = quests[p.quest].goal
      assert(claim(p))
      assert.equal(p.ending, choice)
    }
    assert.equal(p.quest, next)
  }
})
