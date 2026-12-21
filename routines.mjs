// One local day is twelve real minutes. Schedules are tied to the world
// clock, so two visitors see the same shift, even after leaving the area.
const jobs = [
  ['rest', 'gather', 'gather', 'trade', 'visit', 'patrol'],
  ['rest', 'gather', 'trade', 'trade', 'trade', 'visit'],
  ['rest', 'gather', 'work', 'work', 'visit', 'work'],
  ['guard', 'patrol', 'work', 'work', 'visit', 'guard'],
  ['patrol', 'guard', 'visit', 'guard', 'patrol', 'guard'],
  ['guard', 'gather', 'work', 'patrol', 'work', 'guard'],
]
const friends = { Pip: 'Mori', Mori: 'Anko', Anko: 'Mori', Nami: 'Goro', Rook: 'Goro', Goro: 'Nami' }
export function partner(f, area) {
  const peers = area.residents.filter((r) => r.id !== f.id && !r.beast && r.homeY > 0 && r.homeY < 850)
  return (
    peers.find((r) => r.name === friends[f.name]) ||
    peers.find((r) => r.role === (f.role === 1 ? 2 : 1)) ||
    peers[0]
  )
}
export function choices(f) {
  if (f.beast) return ['patrol']
  if (f.homeY > 950) return ['gather', 'work', 'rest']
  if (f.homeY < 0) return ['guard', 'patrol', 'rest']
  if (f.district === 'watch') return ['guard', 'patrol', 'rest']
  if (f.district === 'garden' || f.district === 'quarry') return ['gather', 'work', 'rest']
  return [...new Set(jobs[f.role])]
}
const action = [
  'Tending lilies',
  'Opening the stall',
  'Hammering brass',
  'Teaching footwork',
  'Keeping watch',
  'Reading the wind',
]
export function activity(f) {
  const goal = f.life.goal
  if (f.boss) return 'Guarding the pass'
  if (f.beast) return f.homeY > 950 ? 'Guarding the crystals' : 'Prowling the den'
  if (goal === 'visit') return f.life.friend ? 'Visiting ' + f.life.friend : 'Calling on a friend'
  if (goal === 'rest') return 'Resting'
  if (f.homeY > 950) return 'Mining blue ore'
  if (f.homeY < 0) return 'Watching the sky road'
  if (goal === 'gather')
    return ['Gathering herbs', 'Restocking', 'Collecting ore'][f.role] || 'Gathering supplies'
  if (goal === 'guard') return 'Standing guard'
  if (goal === 'patrol') return 'Walking the boundary'
  if (goal === 'trade') return ['Delivering herbs', 'Tending the stall', 'Trading tools'][f.role] || 'Trading'
  return action[f.role]
}
export function shift(f, area, effects, now) {
  const life = f.life
  const hour = Math.floor(now / 30000) % 24
  const allowed = choices(f)
  if (f.beast) return 'patrol'
  if (f.damage >= 60) return 'rest'
  if (life.intentUntil > now && allowed.includes(life.intent)) return life.intent
  if (hour > 4 && hour < 17) {
    if (f.role === 2 && effects?.bell && f.homeY > 0) return f.homeY > 950 ? 'gather' : 'work'
    if (f.role === 0 && effects?.lilies && f.homeY > 0) return 'gather'
    if (f.role === 4 && effects?.road) return 'guard'
  }
  let goal = jobs[f.role][Math.floor(hour / 4)]
  if (!allowed.includes(goal)) goal = allowed[Math.floor(hour / 4) % allowed.length]
  if (goal === 'visit' && !partner(f, area)) return 'rest'
  return goal
}

export function assign(f, area, goal, now = Date.now()) {
  const life = f.life
  life.goal = goal
  life.friend = goal === 'visit' ? partner(f, area)?.name : ''
  life.lastPlan = now
  life.thought = activity(f)
}

// Only update a route when a shift changes or an agent arrives. The physics
// loop follows these targets; shoppers never walk toward a cave underneath.
export function destination(f, area, phase, neighbors) {
  const goal = f.life.goal
  const center = f.region * 1080
  const deep = f.homeY > 950,
    high = f.homeY < 0
  if (f.beast) return f.home + (phase < 5 ? -1 : phase < 11 ? 0 : 1) * (f.boss ? 77 : 46)
  if (goal === 'rest') return f.home
  if (high) return f.home + (phase < 8 ? 106 : -106)
  if (deep) return area.nodes.find((n) => n.type === 'ore' && n.y === area.lower[2])?.x ?? f.home
  const node = (type) => area.nodes.find((n) => n.type === type && n.y === area.y)?.x
  const dir = area.town && node('forge') < node('shop') ? -1 : 1
  if (goal === 'visit') {
    const friend = partner(f, area)
    if (friend) {
      const other = neighbors?.get(friend.id)
      const side = friend.home < f.home ? 1 : -1
      if (other?.life.goal === 'visit' && other.life.friend === f.name)
        return (f.home + friend.home) / 2 + side * 54
      const meeting = other && !other.dead && Math.abs(other.x - friend.home) < 480 ? other.x : friend.home
      return meeting + side * 104
    }
  }
  if (goal === 'trade') return (node('shop') ?? f.home) + dir * (f.role === 0 ? -115 : f.role === 2 ? 95 : 34)
  if (goal === 'gather') {
    const target = node(['herb', 'wood', 'ore'][f.role]) ?? node('wood') ?? f.home
    return target + dir * (f.role === 0 ? -58 : f.role === 1 ? 43 : -53)
  }
  if (goal === 'guard') return center + (f.home < center ? -1 : 1) * 322
  if (goal === 'patrol') return center + (f.home < center ? -1 : 1) * (phase < 8 ? 195 : 336)
  if (f.role === 2) return node('forge') !== undefined ? node('forge') + dir * 46 : f.home
  return f.home
}
