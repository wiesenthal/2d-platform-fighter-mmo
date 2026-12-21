import { castArt } from './arts.mjs'
import { roster, limit } from './public/world.js'
import { travelOnCast } from './public/movement.js'

// A second neutral B can redirect a live projectile, interrupt the first
// motion or cash it in. Side and down specials always keep their own shots.
export function castFollow(battle, f, a) {
  const { id, kind, x, y } = f
  const { weapon } = roster[kind].discipline
  const face = a.face
  const own = (s) => s.owner === id && s.kind === kind && s.neutral
  const live = battle.shots.filter(own)
  const lead = live[0]
  const aim = lead?.x ?? x + face * 139
  const height = lead ? lead.y + 46 : y
  const ground = (at) => battle.floor(at, y)[0]?.[2] ?? y
  travelOnCast(f, a)
  if (!['fox', 'rapier', 'thruster', 'palm', 'drum'].includes(weapon))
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
  const warp = () => {
    f.x = x + limit(aim - x, -485, 485)
    f.y = y + limit(height - y, -225, 170)
    f.ground = -1
    f.inv = 0.108
    battle.emit('dash', id, Math.round(x), Math.round(y))
  }
  const bridge = () => {
    const span = Math.abs(f.x - x)
    const [s] = emit('blink', 14, 'lift', 0, 0.139, {}, x, y)
    s.x = (x + f.x) / 2
    s.radius = Math.max(62, span / 2)
    s.y = (y + f.y) / 2 - 46
  }
  switch (weapon) {
    case 'fox':
      bridge()
      break
    case 'bell':
      burst(x, y + 24, 214, 17, 'push')
      break
    case 'wave':
      emit('well', 16, 'lift', 0, 0.62, { offset: 0 }, aim, height)
      break
    case 'quill':
      for (const s of live) {
        s.type = 'return'
        s.life = 0.73
        s.neutral = false
        s.hit.clear()
        battle.shots.push(s)
      }
      break
    case 'bloom':
      emit('spout', 10, 'slow', 524, 0.38, { count: 3, spacing: 74 }, aim - 144 * face, ground(aim))
      break
    case 'coin':
      for (const s of live) burst(s.x, s.y + 46, 74, 8, 'drain')
      break
    case 'hammer':
      emit('spout', 20, 'sky', 970, 0.42, {}, aim - 70 * face, ground(aim))
      break
    case 'katana':
      bridge()
      emit('rush', 12, 'sky', 0, 0.198)
      break
    case 'flag':
      emit('orbit', 11, 'lift', 0, 0.48, { count: 3, ring: 128, spin: 12, rise: 87 })
      break
    case 'moon':
      warp()
      burst(x, y, 146, 13, 'drain')
      break
    case 'paw':
      emit('bounce', 8, 'tap', 636, 0.92, { count: 3 })
      break
    case 'ice':
      warp()
      burst(f.x, f.y, 143, 12, 'slow')
      break
    case 'mane':
      emit('wave', 15, 'push', 773, 0.56)
      break
    case 'tusk':
      emit('rush', 18, 'sky', 0, 0.19, {}, x, y, -face)
      break
    case 'reaper':
      emit('storm', 18, 'drain', 0, 0.145, { count: 1 }, aim - 70 * face, ground(aim))
      break
    case 'thunder':
      emit('storm', 15, 'shock', 0, 0.192, { count: 2, spacing: 207 }, x - 174 * face, y)
      break
    case 'rapier':
      emit('lance', 12, 'lift', 932, 0.64)[0].vy = -469
      break
    case 'piston':
      burst(aim, height, 179, 18, 'push')
      break
    case 'hex':
      emit('orbit', 9, 'drain', 0, 1.04, { count: 3, spin: -7, ring: 132, rise: 101 })
      break
    case 'palm':
      burst(x, y, 205, 17, 'push', 0.32)
      break
    case 'tongue':
      emit('trap', 14, 'sky', 0, 1.74, { offset: 0, arm: 0.09 })
      break
    case 'sun':
      emit('fan', 9, 'push', 941, 0.68, { count: 5, pierce: true }, aim - 37 * face, height)
      break
    case 'horn':
      emit('orbit', 13, 'carry', 0, 0.75, { spin: 15, ring: 90, rise: 57 })
      break
    case 'arrow':
      emit('fan', 7, 'slow', 735, 0.55, { count: 7 }, aim - 37 * face, height)
      break
    case 'anchor':
      emit('trap', 23, 'lift', 0, 2.3, { offset: 0, arm: 0.35 }, aim, ground(aim))
      break
    case 'lamp': {
      const lights = emit('seek', 10, 'drain', 777, 0.88, { count: Math.max(1, live.length) })
      for (const [i, s] of live.entries()) {
        lights[i].x = s.x
        lights[i].y = s.y
      }
      break
    }
    case 'stone':
      for (const sign of [-1, 1]) {
        const at = live.find((s) => s.face === sign)?.x ?? x + 182 * sign
        emit('spout', 17, 'lift', 828, 0.48, {}, at - 70 * sign, ground(at), sign)
      }
      break
    case 'fang':
      for (const s of live) {
        const [trail] = emit('return', 12, 'pull', 796, 1.28, {}, s.x - 37 * face, s.y + 46)
        trail.life = 0.75
      }
      break
    case 'thruster':
      emit('slug', 17, 'push', 970, 0.52, {}, x, y, -face)
      break
    case 'kite':
      warp()
      emit('rush', 13, 'lift', 0, 0.18)
      break
    case 'staff':
      for (const sign of [-1, 1]) {
        const [wall] = emit('spout', 14, 'hold', 0, 0.46, {}, x + 205 * face - sign * 257, y, sign)
        wall.vx = sign * 421
      }
      break
    case 'shark':
      emit('rush', 19, 'sky', 0, 0.217)
      break
    case 'gum':
      warp()
      burst(f.x, f.y, 113, 11, 'pull')
      break
    case 'fan':
      emit('rain', 9, 'spike', 1420, 0.45, { count: 5, spacing: 51 }, aim - 156 * face, ground(aim))
      break
    case 'coal':
      emit('trap', 11, 'lift', 0, 0.93, { count: 4, offset: 49, spacing: 93, arm: 0.136 })
      break
    case 'drum':
      burst(x, y, 238, 17, 'shock', 0.238)
      break
  }
}
