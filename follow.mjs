import { castArt } from './arts.mjs'
import { roster } from './public/world.js'
import { travelOnCast } from './public/movement.js'

// A second neutral B can redirect a live projectile, interrupt the first
// motion or cash it in. Side and down specials always keep their own shots.
export function castFollow(battle, f, a) {
  const { id, kind, x, y } = f
  const { weapon } = roster[kind].discipline
  const face = a.face
  const own = (s) => s.owner === id && s.kind === kind && s.neutral
  const live = battle.shots.filter(own)
  const lead = weapon === 'fork' ? live.at(-1) : live[0]
  const aim = lead?.x ?? x + face * 139
  const height = lead ? lead.y + 46 : y
  const ground = (at) => battle.floor(at, y)[0]?.[2] ?? y
  travelOnCast(f, a)
  battle.shots = battle.shots.filter((s) => !own(s))
  function emit(pattern, damage, effect, speed, life, options = {}, at = f.x, foot = f.y, dir = face) {
    const before = battle.shots.length
    castArt(
      battle,
      { id, kind, x: at, y: foot },
      { move: 'extra', face: dir },
      { pattern, damage, effect, speed, life, ...options },
    )
    return battle.shots.slice(before)
  }
  const burst = (at, foot, radius, damage, effect, delay = 0) => {
    const [s] = emit('pulse', damage, effect, 0, 0.23, { fixed: true, radius }, at, foot)
    s.delay = delay
  }
  switch (weapon) {
    case 'frill':
      emit('spout', 12, 'lift', 615, 0.39, { count: 3, spacing: 82 }, aim - 152 * face, ground(aim))
      break
    case 'fork':
      emit('lance', 17, 'sky', 692, 0.5, { pierce: true }, aim - 37 * face, lead ? lead.y + 6 : y)
      break
    case 'shell':
      burst(x, y + 14, 172, 20, 'spike')
      break
    case 'silk':
      emit('orbit', 8, 'hold', 0, 0.56, { count: 3, spin: 13, ring: 99, rise: 77 })
      break
    case 'arrow':
      emit('fan', 8, 'slow', 897, 0.69, { count: 5 }, aim - 37 * face, height)
      break
    case 'stone':
      emit('bounce', 22, 'push', 1072, 0.76, { bounce: 351 }, aim - 37 * face, height)
      break
    case 'magnet':
      for (const shot of live) burst(shot.x, shot.y + 46, 132, 13, 'shock')
      break
    case 'thruster':
      emit('rush', 19, 'lift', 0, 0.19, {}, x, y, -face)
      break
  }
}
