import { keys as k } from './world.js'

export const directions = k.left | k.right | k.up | k.down
// Judge a tilt vs a flick at the device. Several direction and button
// packets can arrive in one server step, especially on a phone.
export const flickMs = 75
export function aimTiming() {
  let previous = 0,
    lastAim = 0,
    pressedAt = -Infinity
  return (mask, now) => {
    const pressed = mask & ~previous
    previous = mask
    if (pressed & directions) {
      lastAim = pressed & directions
      pressedAt = mask & k.soft ? -Infinity : now
    }
    if (pressed & k.attack && mask & directions)
      return !!(lastAim & mask) && !(mask & k.soft) && now - pressedAt < flickMs
  }
}
export const buttons = k.jump | k.attack | k.special | k.dash | k.rise | k.power | k.shield | k.grab
export const smashes = new Set(['power', 'upPower', 'downPower'])
export const aerials = new Set(['aerial', 'forwardAir', 'backAir', 'upAir', 'dive'])
export const horizontal = (mask) => Number(!!(mask & k.right)) - Number(!!(mask & k.left))
export const vertical = (mask) => Number(!!(mask & k.down)) - Number(!!(mask & k.up))
export const specialFor = (mask) =>
  vertical(mask) < 0 ? 'rise' : vertical(mask) > 0 ? 'low' : horizontal(mask) ? 'side' : 'special'
export const cooldownKey = { special: 'specialCd', low: 'lowCd', side: 'sideCd', rise: 'riseCd' }
export const cooldown = (kind, name) =>
  name === 'rise'
    ? 1.05
    : name === 'low'
      ? kind.cooldown
      : name === 'side'
        ? Math.min(1.18, kind.cooldown * 0.59)
        : Math.max(0.46, kind.cooldown * 0.38)
export function command(mask, airborne, face, flick = false, running = false) {
  const x = horizontal(mask),
    y = vertical(mask)
  if (mask & k.grab || (mask & (k.shield | k.dash) && mask & k.attack)) return airborne ? null : 'grab'
  if (mask & k.shield) return airborne ? 'dash' : y > 0 ? 'parry' : 'shield'
  if (mask & k.dash) return y > 0 ? 'parry' : 'dash'
  if (mask & k.rise) return 'rise'
  if (mask & k.special) return specialFor(mask)
  if (!(mask & (k.attack | k.power))) return null
  if (airborne)
    return y < 0 ? 'upAir' : y > 0 ? 'dive' : !x ? 'aerial' : x === face ? 'forwardAir' : 'backAir'
  if (mask & k.power || (flick && (x || y))) return y < 0 ? 'upPower' : y > 0 ? 'downPower' : 'power'
  if (y < 0) return 'upTilt'
  if (y > 0) return 'sweep'
  return !x ? 'attack' : running ? 'dashAttack' : 'tilt'
}

export function gamepadMask(pad) {
  const button = (i) => !!pad.buttons[i]?.pressed
  const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes
  let mask =
    (button(0) ? k.jump : 0) |
    (button(2) ? k.attack : 0) |
    (button(1) ? k.special : 0) |
    (button(3) ? k.rise : 0) |
    (button(4) || button(5) ? k.shield : 0) |
    (button(7) ? k.power : 0) |
    (button(6) ? k.grab : 0)
  if (Math.max(Math.abs(rx), Math.abs(ry)) > 0.67) {
    const direction = Math.abs(ry) > Math.abs(rx) ? (ry < 0 ? k.up : k.down) : rx < 0 ? k.left : k.right
    return mask | direction | k.power
  }
  mask |=
    (lx < -0.35 || button(14) ? k.left : 0) |
    (lx > 0.35 || button(15) ? k.right : 0) |
    (ly > 0.5 || button(13) ? k.down : 0) |
    (ly < -0.5 || button(12) ? k.up : 0)
  if (mask & directions && Math.max(Math.abs(lx), Math.abs(ly)) < 0.8 && ![12, 13, 14, 15].some(button))
    mask |= k.soft
  return mask
}
