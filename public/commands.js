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

// The second stick aims an attack without changing movement or facing.
export function attackDirection(mask) {
  if (mask & k.power) {
    if (mask & k.aimLeft) return k.left
    if (mask & k.aimRight) return k.right
    if (mask & k.aimUp) return k.up
    if (mask & k.aimDown) return k.down
  }
  return mask & directions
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
  mask |=
    (lx < -0.35 || button(14) ? k.left : 0) |
    (lx > 0.35 || button(15) ? k.right : 0) |
    (ly > 0.5 || button(13) ? k.down : 0) |
    (ly < -0.5 || button(12) ? k.up : 0)
  if (mask & directions && Math.max(Math.abs(lx), Math.abs(ly)) < 0.8 && ![12, 13, 14, 15].some(button))
    mask |= k.soft
  if (Math.max(Math.abs(rx), Math.abs(ry)) > 0.67) {
    const aim = Math.abs(ry) > Math.abs(rx) ? (ry < 0 ? k.aimUp : k.aimDown) : rx < 0 ? k.aimLeft : k.aimRight
    mask |= k.power | aim
  }
  return mask
}

// First contact, active span and recovery in 60 Hz frames. A charged attack
// starts this clock on release. A dash keeps its own velocity and pivot.
// prettier-ignore
export const groundedFrames = [
 {tilt:[9,5,8],upTilt:[5,9,10],sweep:[4,9,10],dashAttack:[4,12,9],power:[5,9,15],upPower:[6,11,16],downPower:[6,14,15]},
 {tilt:[10,7,17],upTilt:[9,12,16],sweep:[6,6,8],dashAttack:[11,10,23],power:[24,10,26],upPower:[17,13,21],downPower:[8,19,20]},
 {tilt:[10,7,18],upTilt:[10,13,17],sweep:[8,13,16],dashAttack:[8,12,21],power:[21,8,29],upPower:[15,16,21],downPower:[11,18,21]},
 {tilt:[3,10,8],upTilt:[4,10,7],sweep:[4,9,7],dashAttack:[3,10,9],power:[8,10,15],upPower:[7,12,13],downPower:[6,14,15]},
 {tilt:[9,8,17],upTilt:[8,12,16],sweep:[11,8,12],dashAttack:[10,9,23],power:[19,8,27],upPower:[13,21,23],downPower:[16,21,26]},
 {tilt:[5,15,15],upTilt:[9,13,18],sweep:[7,9,14],dashAttack:[4,14,13],power:[15,12,23],upPower:[13,14,21],downPower:[10,20,22]},
 {tilt:[4,15,9],upTilt:[4,11,10],sweep:[3,7,8],dashAttack:[3,12,11],power:[8,13,16],upPower:[7,13,17],downPower:[7,18,16]},
 {tilt:[3,9,9],upTilt:[5,11,8],sweep:[4,7,9],dashAttack:[3,11,10],power:[9,11,14],upPower:[7,13,12],downPower:[6,13,15]},
]
export function totalFrames([start, active, recovery]) {
  return start + active + recovery
}
// Aerial commitment in simulation frames at 60 Hz. The third column
// starts after the last active frame. A clean landing skips the penalty.
// prettier-ignore
export const airFrames = [
 //             neutral           forward            back               up                 down
 {aerial:[8,19,13,10],forwardAir:[11,10,21,13],backAir:[13,9,25,17],upAir:[9,8,26,16],dive:[14,10,24,18]},
 {aerial:[9,17,17,7],forwardAir:[12,9,23,14],backAir:[6,6,19,10],upAir:[10,11,22,13],dive:[15,9,25,19]},
 {aerial:[7,23,14,8],forwardAir:[10,9,21,12],backAir:[8,6,27,17],upAir:[9,7,23,15],dive:[15,25,22,25]},
 {aerial:[4,15,10,8],forwardAir:[5,10,10,8],backAir:[6,8,13,11],upAir:[4,11,10,9],dive:[6,15,15,13]},
 {aerial:[6,24,13,8],forwardAir:[11,7,20,11],backAir:[13,7,24,16],upAir:[9,21,17,13],dive:[19,11,27,23]},
 {aerial:[5,15,19,14],forwardAir:[5,13,23,17],backAir:[8,9,18,11],upAir:[8,9,21,15],dive:[7,14,26,21]},
 {aerial:[6,17,14,9],forwardAir:[5,9,11,8],backAir:[8,11,21,14],upAir:[5,14,13,11],dive:[9,14,17,15]},
 {aerial:[4,14,12,9],forwardAir:[5,11,18,15],backAir:[5,8,15,10],upAir:[4,9,11,8],dive:[6,12,18,13]},
]
export function landingFrames(kind, move, age) {
  const [start, active, recovery, land] = airFrames[kind][move]
  const frame = Math.round(age * 60)
  return frame < 3 || frame >= start + active + recovery - 5 ? 3 : land
}
