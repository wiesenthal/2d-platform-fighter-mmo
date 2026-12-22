import { vertical } from './public/commands.js'
import { castFollow } from './follow.mjs'
import { castArt, advanceArt } from './arts.mjs'
import { roster, step } from './public/world.js'

export function cast(battle, f, a) {
  if (a.move === 'channel') {
    const breath = f.kind === 2
    const angle = vertical(f.mask)
    const offset = breath ? 0 : a.beat % 2 ? 13 : -13
    return castArt(
      battle,
      f,
      a,
      breath
        ? {
            pattern: 'ember',
            damage: 4,
            effect: 'tap',
            speed: 815 - 155 * a.charge,
            life: 0.396,
            vy: 85 + 420 * angle,
          }
        : {
            pattern: 'needle',
            damage: 3,
            effect: 'tap',
            speed: 1280,
            life: 0.43,
            offset,
            vy: angle * 510 - offset * 4,
          },
    )
  }
  if (a.move === 'intake')
    return castArt(battle, f, a, { pattern: 'intake', damage: 15, speed: 0, life: 0.91, effect: 'push' })
  if (a.move === 'follow') return castFollow(battle, f, a)
  const art = roster[f.kind].kit[a.move]
  if (!art) return
  if (a.move === 'low' && a.reacted) {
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
      if (a.primed) return
      return castArt(battle, f, a, art)
    case 'fork':
      if (power < 0.22) castArt(battle, f, a, art)
      else extra('kiln', 15 + power * 8, 'lift', 0, 0.245, { count: 1 + Math.floor(power * 3), spacing: 103 })
      return
    case 'shell':
      if (full) return extra('flare', 7, 'push', 868, 0.37, { count: 3, vy: vertical(f.mask) * 390 + 85 })
      return castArt(battle, f, a, { ...art, vy: 92 })
    case 'silk':
      if (full)
        return castArt(battle, f, a, {
          ...art,
          pattern: 'snake',
          damage: 3,
          speed: 996,
          life: 0.62,
          count: 4,
        })
      return castArt(battle, f, a, art)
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
      if (full) {
        extra('quarry', 22, 'push', 0, 0.11)
        extra('wave', 10, 'lift', 695, 0.533)
      }
      return
    case 'magnet':
      if (!a.primed) castArt(battle, f, a, art)
      if (full) extra('blink', 13, 'shock', 0, 0.132, { beam: 575 })
      return
    case 'thruster':
      if (full) {
        castArt(battle, f, a, { ...art, damage: 28, effect: 'push' })
        const fist = battle.shots.at(-1)
        fist.art = { ...fist.art, pattern: 'flarePunch' }
        return
      }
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
