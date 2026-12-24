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
      if (dir === -f.attack.face && age >= 4) f.vx = dir * (age < turn ? 259 : 405)
      break
    case 'float':
      f.vx = speed * (age < turn ? 0.4 : 1.45)
      if (age === turn) f.vy = -225
      if (age >= turn) f.vx += dir * 705
      if (age > turn && age < turn + 8) f.vy = Math.min(-110, f.vy)
      break
    case 'glide':
      // Banking back brakes the long glide, trading distance for height.
      f.vx = speed * (age < turn ? 0.84 : dir === -f.attack.face ? 0.24 : 1)
      if (age === turn) f.vy = dir === -f.attack.face ? -571 : -322
      if (age > turn && age < turn + 9) f.vy = Math.min(f.vy, -210)
      break
    case 'jets': {
      const target = dir * 384
      f.vx += Math.max(-44, Math.min(44, target - f.vx))
      if (age < turn || (age < 48 && f.mask & (keys.rise | keys.special))) f.vy = age < 4 ? -style.vy : -626
      break
    }
    case 'swing':
      // Lift the blade first. Once the weight starts down the dive is committed.
      if (f.ground >= 0) {
        f.vx = f.vy = 0
      } else if (age >= turn || (age >= 13 && (f.mask & keys.down || f.vy > 600))) {
        f.vx = 0
        f.vy = 1240
      } else {
        f.vx = age < 5 ? 0 : speed
        if (age < 5) f.vy = age === 0 ? -794 : -110
        if (age === 5) f.vy = -style.vy
      }
      break
    case 'piston':
      if (!f.attack.fromAir) {
        f.vx = age < 3 || age >= 26 ? 0 : dir * 423
      } else {
        const target = dir * vx * (age < turn ? 1 : 0.54)
        f.vx += Math.max(-65, Math.min(65, target - f.vx))
        if (dir && age < turn) f.vy += 10
      }
      break
    case 'vault': {
      const pin = f.attack.detail?.pin
      if (f.attack.hit.size) break
      if (pin && age < 22 && dir !== -f.attack.face) {
        f.vx = Math.max(-566, Math.min(566, (pin[0] - f.x) * 9))
      } else {
        f.vx = dir * (age < turn ? 298 : vx)
      }
      break
    }
    case 'zigzag':
      // Lean into a crossing to widen the weave or turn against it to stack hits.
      f.vx = speed * (Math.floor(phase) % 2 ? -1 : 1) + dir * 340
      break
  }
}
