import { recipes, stock, names, indexOf } from './public/world.js'
import { progress, earn } from './progress.mjs'
export function reachable(f, obj, r = 124) {
  return !!obj && !f.dead && Math.abs(f.x - obj.x) <= r && Math.abs(f.y - obj.y) < 105
}
export function nearNodes(battle, f) {
  return [...battle.map.nearby(f.x).flatMap((a) => a.nodes), ...battle.buildings].filter((n) =>
    reachable(f, n),
  )
}
export function gather(battle, f, key, now = Date.now()) {
  const p = f.profile,
    n = nearNodes(battle, f).find((n) => n.id === key)
  if (!n || !['wood', 'herb', 'ore', 'chest'].includes(n.type)) return 'Move closer to gather.'
  if (battle.collected[key] > now) return 'Someone already collected that.'
  const t = n.type
  battle.collected[key] = now + (t === 'chest' ? 120000 : 26000)
  const chapter = { wood: 'road', herb: 'lilies', ore: 'bell' }[t]
  const count = (t === 'wood' ? 3 : 2) + (battle.effects?.[chapter] === 3 ? 1 : 0)
  if (t === 'chest') {
    p.bag.tonic++
    earn(p, 22, 25)
    progress(p, t)
    return '+25 gold   +22 XP   +1 tonic'
  }
  p.bag[t] += count
  progress(p, t, count)
  earn(p, 6, 0)
  return '+' + count + ' ' + names[t] + '   +6 XP'
}
export function trade(battle, f, key, buy) {
  const p = f.profile
  if (!nearNodes(battle, f).some((n) => n.type === 'shop')) return 'Visit a turquoise shop to trade.'
  const product = stock.find(([k]) => k === key)
  if (!product) return
  const price = buy ? product[1] : Math.floor(product[1] * 0.6)
  if (buy && p.coins < price) return 'You need more gold.'
  if (!buy && p.bag[key] < 1) return 'You do not own that.'
  p.coins += buy ? -price : price
  p.bag[key] += buy ? 1 : -1
  progress(p, 'trade')
  return (buy ? 'Bought ' : 'Sold ') + names[key]
}
export function craft(battle, f, key) {
  const p = f.profile
  if (f.dead) return 'Wait until you return.'
  if (key === 'drink') {
    if (!p.bag.tonic || !f.damage) return 'Save your tonic for an injury.'
    p.bag.tonic--
    f.damage = Math.max(0, f.damage - 40)
    return 'Used tonic'
  }
  const recipe = recipes.find((r) => r.key === key)
  if (!recipe) return
  const costs = { ...recipe.cost }
  if (key === 'tonic' && nearNodes(battle, f).some((n) => n.type === 'forge')) costs.herb = 1
  if (key === 'shard' && p.bag.shard >= 5) return 'Bell shards at full power.'
  if (Object.entries(costs).some(([k, n]) => p.bag[k] < n)) return 'Gather more supplies first.'
  if (['camp', 'lookout', 'forge'].includes(key)) {
    if (f.ground !== 0) return 'Build on solid ground.'
    const a = battle.map.at(f.x)
    if (f.x < a.a + 90 || f.x > a.b - 90) return 'Move away from the ledge.'
    if (a.town || battle.buildings.some((obj) => Math.abs(obj.x - f.x) < 170))
      return 'Find a clear site outside town.'
    if (key === 'camp' && p.camp !== null) {
      const prev = battle.buildings.findIndex((s) => s.type === 'camp' && s.owner === p.uid)
      if (prev >= 0) battle.buildings.splice(prev, 1)
    }
    if (key === 'camp') p.camp = Math.round(f.x)
    battle.buildings.push({
      id: p.uid + '-' + Date.now(),
      owner: p.uid,
      by: p.name,
      type: key,
      x: Math.round(f.x),
      y: a.y,
    })
  } else p.bag[key]++
  for (const [k, n] of Object.entries(costs)) p.bag[k] -= n
  progress(p, key)
  earn(p, 14, 0)
  return names[key] + ' ready   +14 XP'
}
export function demolish(battle, f, id) {
  const i = battle.buildings.findIndex((n) => n.id === id && n.owner === f.profile.uid && reachable(f, n))
  if (i === -1) return 'Stand by your structure to pack it up.'
  const [obj] = battle.buildings.splice(i, 1)
  if (obj.type === 'camp') f.profile.camp = null
  for (const [key, n] of Object.entries(recipes.find((r) => r.key === obj.type).cost))
    f.profile.bag[key] += Math.floor(n / 2)
  if (obj.type === 'lookout')
    for (const a of battle.fighters.values()) {
      if (a.ground === 1 && a.path?.[0] === obj.x - 128 && a.path[2] === obj.y - 165) a.ground = -1
    }
  return 'Packed up ' + names[obj.type]
}
export function nearbyChanges(battle, i) {
  const buildings = battle.buildings.filter((b) => Math.abs(indexOf(b.x) - i) <= 2)
  const collected = Object.keys(battle.collected).filter(
    (key) => Math.abs(Number(key.split(':')[0]) - i) <= 2,
  )
  return { t: 'land', collected, buildings }
}
