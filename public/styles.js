import { keys } from './world.js'
export function fly(f, style) {
  const { path, turn, vx } = style
  const age = Math.round(f.attack.age * 60)
  const speed = f.attack.face * vx
  const dir = Number(!!(f.mask & keys.right)) - Number(!!(f.mask & keys.left))
  const phase = age / turn
  switch (path) {
    case 'uppercut':
      f.vx = speed * Math.max(0, 1 - phase)
      break
    case 'float':
      f.vx = speed * (age < turn ? 0.4 : 1.45)
      if (age === turn) f.vy = -225
      if (age >= turn) f.vx += dir * 705
      if (age > turn && age < turn + 8) f.vy = Math.min(-110, f.vy)
      break
    case 'glide':
      f.vx = speed * (age < turn ? 0.84 : 1)
      if (age === turn) f.vy = -322
      if (age > turn && age < turn + 9) f.vy = Math.min(f.vy, -210)
      break
    case 'jets': {
      const target = dir * 384
      f.vx += Math.max(-44, Math.min(44, target - f.vx))
      if (age < turn || (age < 48 && f.mask & (keys.rise | keys.special))) f.vy = age < 4 ? -style.vy : -626
      break
    }
    case 'swing':
      f.vx = speed * Math.cos((phase * Math.PI) / 2)
      if (age >= turn && f.mask & keys.down) {
        f.vx *= 0.28
        f.vy = 1050
      }
      break
    case 'piston':
      f.vx = speed * (age < turn ? 1 : 0.09) + dir * 335
      if (age === turn - 3) f.vy = -60
      if (age === turn) f.vy = -1034
      break
    case 'vault':
      f.vx = speed * (age < turn ? 0.13 : 1)
      if (dir === -f.attack.face && age >= turn) f.vx = dir * 360
      if (age === turn) f.vy *= 0.69
      break
    case 'zigzag':
      f.vx = speed * (Math.floor(phase) % 2 ? -1 : 1)
      break
  }
}
