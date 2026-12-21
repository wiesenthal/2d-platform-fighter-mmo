import { vertical } from './public/commands.js'
import { castFollow } from './follow.mjs'
import { castArt, advanceArt } from './arts.mjs'
import { roster, step } from './public/world.js'

export function cast(battle, f, a) {
  if (a.move === 'follow') return castFollow(battle, f, a)
  const art = roster[f.kind].kit[a.move]
  if (!art) return
  if (a.move === 'low' && a.reacted) {
    if (art.guard === 'absorb') return castArt(battle, f, a, { ...art, radius: 237, life: 0.41, damage: 25 })
    if (art.guard === 'reply')
      return castArt(battle, f, a, { ...art, damage: 26, effect: 'sky', count: 1, radius: 252 })
    if (art.guard === 'weave') return castArt(battle, f, a, { ...art, count: 3, damage: 6, ring: 71 })
  }
  if (a.move !== 'special') return castArt(battle, f, a, art)
  const power = a.charge || 0
  const full = power >= 0.99
  // Auxiliary casts share the neutral shot's lifetime for the double-B input.
  const extra = (pattern, damage, effect, speed, life, params = {}) => {
    const n = battle.shots.length
    castArt(battle, f, { move: 'extra', face: a.face }, { pattern, damage, effect, speed, life, ...params })
    for (let i = n; i < battle.shots.length; i++) battle.shots[i].neutral = true
  }
  switch (roster[f.kind].discipline.weapon) {
    case 'frill':
      if (full) extra('well', 7, 'pull', 0, 0.44, { offset: 246 })
      if (a.primed) return
      return castArt(battle, f, a, { ...art, speed: art.speed + power * 244 })
    case 'fork':
      castArt(battle, f, a, { ...art, damage: art.damage + power * 6 })
      if (full) extra('spout', 8, 'sky', 519, 0.375, { count: 4, spacing: 87 })
      return
    case 'shell':
      if (full)
        return castArt(battle, f, a, {
          pattern: 'fan',
          count: 5,
          damage: 6,
          speed: 736,
          life: 0.336,
          effect: 'tap',
        })
      break
    case 'silk':
      if (full) {
        castArt(battle, f, a, { ...art, pattern: 'snake', count: 5, life: 0.64, damage: 3, speed: 930 })
        return
      }
      break
    case 'arrow': {
      const at = battle.shots.length
      castArt(battle, f, a, {
        ...art,
        speed: 1256 + power * 853,
        damage: art.damage + power * 15,
        effect: full ? 'push' : 'slow',
      })
      battle.shots[at].vy = power * 808 * vertical(f.mask)
      return
    }
    case 'stone':
      castArt(battle, f, a, art)
      if (full) extra('wave', 10, 'lift', 695, 0.533)
      return
    case 'magnet':
      if (!a.primed) castArt(battle, f, a, art)
      if (full) extra('blink', 13, 'shock', 0, 0.132, { beam: 575 })
      return
    case 'thruster':
      if (full) return castArt(battle, f, a, { ...art, damage: 28, effect: 'push' })
  }
  castArt(battle, f, a, art)
}

export function advanceShot(battle, s) {
  const f = battle.fighters.get(s.owner)
  if (!f || f.dead || f.kind !== s.kind) return false
  if (s.delay > 0) {
    s.delay -= step
    return true
  }
  s.life -= step
  return advanceArt(battle, f, s)
}
