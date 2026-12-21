import { castFollow } from './follow.mjs'
import { travelOnCast } from './public/movement.js'
import { contact, shotGeometry } from './public/motion.js'
import { castArt, advanceArt } from './arts.mjs'
import { limit, step, roster } from './public/world.js'

const round = Math.round
export function cast(battle, f, a) {
  const { face, move } = a
  if (move === 'follow') return castFollow(battle, f, a)
  const art = roster[f.kind].kit?.[move]
  if (art) return castArt(battle, f, a, art)
  const x = f.x,
    y = f.y - 47
  travelOnCast(f, a)
  function add(type, at, height, vx, vy, life, delay = 0) {
    a.contacts ??= new Set()
    battle.shots.push({
      sid: ++battle.serial,
      owner: f.id,
      kind: f.kind,
      neutral: move === 'special',
      x: at,
      y: height,
      vx,
      vy,
      life,
      delay,
      type,
      face,
      hit: type === 'mist' || type === 'quake' ? a.contacts : new Set(),
    })
  }
  if (move === 'special') {
    for (const angle of f.kind === 3 ? [-0.28, 0, 0.28] : [0]) {
      const speed = [819, 0, 495, 1000][f.kind]
      add('special', x + face * 40, y, face * speed, angle * speed, f.kind === 2 ? 1.62 : 1.06)
    }
  }
  if (move === 'side') {
    if (f.kind === 3) add('return', x + face * 38, y, face * 1050, 0, 1.15)
    if (f.kind === 2) {
      for (let i = 0; i < 4; i++) add('mist', x + face * (i * 75 + 35), y, 0, 0, 0.42)
    }
  }
  if (move !== 'low') return
  if (f.kind === 0) add('mine', x + face * 62, y + 22, 0, 0, 3.6, 0.22)
  if (f.kind === 1) for (const dir of [-1, 1]) add('quake', x + dir * 18, y + 25, dir * 710, 0, 0.59)
  if (f.kind === 2) add('vortex', x + face * 128, y, 0, 0, 1.15)
  if (f.kind === 3) {
    for (let i = -2; i <= 2; i++)
      add('rain', x + face * (171 + i * 65), y - 295, 0, 1190, 0.58, 0.15 + 0.06 * Math.abs(i))
  }
}

export function advanceShot(battle, s) {
  const f = battle.fighters.get(s.owner)
  if (!f || f.dead || f.kind !== s.kind) return false
  const type = s.type || 'special'
  if (s.delay > 0) {
    s.delay -= step
    return true
  }
  s.life -= step
  if (s.art) return advanceArt(battle, f, s)
  if (type === 'return' && s.life < 0.76) {
    if (!s.returning) {
      s.hit.clear()
      s.returning = true
    }
    const dx = f.x - s.x,
      dy = f.y - 48 - s.y,
      d = Math.hypot(dx, dy)
    if (d < 28) return false
    s.vx = (dx / d) * 1190
    s.vy = (dy / d) * 1190
  }
  s.x += s.vx * step
  s.y += s.vy * step
  if (type === 'quake') {
    const floor = battle.floor(s.x, s.y + 22)[0]
    if (floor && Math.abs(s.y + 22 - floor[2]) < 68) s.y = floor[2] - 22
  }
  const victims = []
  const strokes = shotGeometry(s)
  for (const b of battle.fighters.values()) {
    if (!battle.enemy(f, b) || b.inv || s.hit.has(b.id)) continue
    const extra = b.boss ? 40 : 0
    const dx = b.x - s.x,
      dy = b.y - 48 - extra - s.y
    const d = Math.hypot(dx, dy)
    if (type === 'vortex' && s.life > 0.1) {
      if (d < 195 + extra && !b.boss && !b.parry && !b.stun) {
        b.vx = limit(b.vx - dx * 1.7, -540, 540)
        b.slow = Math.max(b.slow, 0.24)
      }
      continue
    }
    if (contact(strokes, s.x, s.y, Math.sign(s.vx) || s.face, b)) victims.push(b)
  }
  for (const b of victims) {
    const face = Math.sign(s.vx) || Math.sign(b.x - s.x) || s.face || 1
    if (b.parry && type === 'special') {
      battle.parry(f, b, false)
      s.neutral = false
      s.owner = b.id
      s.kind = b.kind
      s.vx *= -1
      s.vy *= -1
      s.hit.clear()
      return true
    }
    battle.hit(f, b, type, face, 0, true)
    s.hit.add(b.id)
    if ((type === 'special' && s.kind !== 2) || type === 'rain') return false
  }
  if ((type === 'mine' && victims.length) || (type === 'vortex' && s.life <= 0.1)) {
    battle.emit('burst', f.id, round(s.x), round(s.y), type)
    return false
  }
  return s.life > 0
}
