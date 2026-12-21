import { activity } from './routines.mjs'
import { indexOf, peoples } from './public/world.js'

export function mapView(road, center) {
  const nearby = (x) => Math.abs(indexOf(x) - center) <= 5
  const people = []
  for (const f of road.fighters.values()) {
    if (f.bot && !nearby(f.x) && Math.abs(f.region - center) > 5) continue
    people.push({
      key: f.id,
      name: f.name,
      x: Math.round(f.x),
      y: Math.round(f.y),
      level: f.profile?.level ?? f.level,
      kind: f.kind,
      skin: f.skin,
      role: f.bot ? (f.boss ? 'Boss' : f.beast ? 'Spirit' : peoples[f.role][0]) : 'Player',
      activity: f.bot ? activity(f) : undefined,
      face: f.face,
      dead: !!f.dead,
    })
  }
  const buildings = road.buildings
    .filter((b) => nearby(b.x))
    .map(({ x, y, type, by }) => ({ x, y, type, by }))
  const collected = Object.keys(road.collected).filter((k) => Math.abs(Number(k.split(':')[0]) - center) <= 5)
  return { t: 'atlas', center, people, buildings, collected }
}
