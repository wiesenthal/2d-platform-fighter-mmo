import { castFollow } from './follow.mjs'
import { castArt, advanceArt } from './arts.mjs'
import { roster, step } from './public/world.js'

export function cast(battle, f, a) {
  if (a.move === 'follow') return castFollow(battle, f, a)
  const art = roster[f.kind].kit[a.move]
  if (art) castArt(battle, f, a, art)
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
