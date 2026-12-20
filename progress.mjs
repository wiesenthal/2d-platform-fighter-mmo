import { xpGoal, quests } from './public/world.js'
export function newProfile(name) {
  return {
    name,
    fighter: 0,
    level: 1,
    xp: 0,
    coins: 0,
    kos: 0,
    falls: 0,
    bosses: 0,
    damage: 0,
    quest: 0,
    progress: 0,
    completed: 0,
    trail: 0,
    owned: [0],
    stories: {},
    bag: { wood: 0, ore: 0, herb: 0, tonic: 1, ash: 0, shard: 0 },
    visited: [],
    ending: '',
    camp: null,
    position: null,
  }
}
export function earn(p, xp, coins) {
  p.xp += xp
  p.coins += coins
  while (p.xp >= xpGoal(p.level)) {
    p.xp -= xpGoal(p.level)
    p.level++
  }
}
export function claim(p, choice) {
  const q = quests[p.quest]
  if (q.type === 'choice' && ['ring', 'carry'].includes(choice)) {
    p.ending = choice
    p.progress = 1
  }
  if (p.progress < q.goal) return false
  earn(p, q.xp, q.gold)
  p.progress = 0
  p.visited = []
  p.quest = p.quest + 1 === quests.length ? 11 : p.quest + 1
  p.completed++
  return true
}
export function progress(p, type, amount = 1) {
  const q = quests[p.quest]
  if (q.type === type) p.progress = Math.min(q.goal, p.progress + amount)
}
export function witness(p, f) {
  progress(p, 'talk')
  if (!p.visited.includes(f.id)) {
    p.visited.push(f.id)
    progress(p, 'witness')
    progress(p, 'visits')
  }
}
