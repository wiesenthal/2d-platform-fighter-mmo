// Mike's blade is measured in facing space above his feet. The same endpoints
// drive the sprite's two hands, the visible steel and the contact capsules.
const pi = Math.PI
const clamp = (n) => Math.max(0, Math.min(1, n))
const mix = (a, b, t) => a + (b - a) * t

// The sword changes sides between the two low cuts. This interval is safe.
export const frontEnd = 13,
  backStart = 21
export const turningBlade = (age) => age > frontEnd && age < backStart

// Angle, reach, grip height, forward offset, blade radius, trail angle.
function track(s, age) {
  const t = s.t
  const wave = Math.sin(pi * t)
  switch (s.move) {
    case 'jab3':
      return [-0.23 + 1.18 * t, 153 + 18 * wave, 43, 14, 16, 0.43]
    case 'tilt':
      return [0.14 - 0.23 * t - (s.angle || 0) * 0.32, 159 + 22 * wave, 58, 12 + 11 * wave, 17, -0.15]
    case 'upTilt':
      return [0.21 + 1.55 * Math.min(1, t * 2.4), 156, 48 + 18 * wave, 23, 18, t < 0.5 ? 0.71 : 0]
    case 'sweep':
      return [-0.025 + 0.13 * t * t, 148 + 11 * wave, 14, 18, 14, 0.14]
    case 'dashAttack':
      return [-0.23 + 1.48 * t, 165, 44 + 21 * wave, 15, 21, 0.66]
    case 'aerial':
      // Pass down across the landing zone and around the far hip.
      return [1.22 - 4.67 * t, 154, 60, 3, 17, -0.85]
    case 'forwardAir':
      return [1.35 - 2.23 * t, 176, 63, 11, 21, -0.79]
    case 'backAir':
      return [2.49 + 0.91 * t, 166, 74, -14, 19, 0.57]
    case 'upAir':
      return [0.33 + 2.57 * t, 164, 71, 0, 20, 0.73]
    case 'dive':
      return [-1.32 - 0.47 * t, 170 - 36 * t, 40, 8, 19, -0.21]
    case 'power':
      return [2.08 - 2.32 * t ** 0.84, 204, 54, 12, 24, -0.95]
    case 'upPower':
      return [-0.12 + 3.37 * t, 185, 54, 0, 23, 0.94]
    case 'downPower':
      if (turningBlade(age))
        return [(pi * (age - frontEnd)) / (backStart - frontEnd), 157, 26 + 32 * wave, 0, 18, 0]
      return age <= frontEnd
        ? [-0.06 + 0.15 * t, 159, 21, 13, 16, 0.16]
        : [pi - 0.86 * (1 - t), 183, 21, -12, 21, 0.2]
    case 'side':
      return [-0.13 + 1.31 * t ** 3, 147, 45, 15, 19, 0.13 + 0.53 * t]
    case 'low':
      return [1.09 - 1.32 * t, 183, 53, 18, 22, -0.84]
    case 'rise':
      if (s.beat === 3) return [-0.13, 163, 22, 11, 23, -0.48]
      if (s.beat === 2) return [-1.32, 173, 42, 11, 20, -0.25]
      return [
        -0.18 + 1.86 * clamp((age - 3) / 8),
        154,
        43 + 22 * clamp(age / 12),
        24,
        20,
        age < 13 ? 0.68 : 0.1,
      ]
  }
}

export function greatbladePose(s, f, age, charge, poseOnly) {
  const rise = s.move === 'rise'
  const counter = s.move === 'low'
  const low = s.move === 'sweep' || s.move === 'downPower'
  if (rise) {
    s.beat = f.ground >= 0 && age > 13 ? 3 : f.vy > 600 && age > 13 ? 2 : 1
    s.pose = s.beat === 3 ? 'low' : s.beat === 2 ? 'plunge' : age < 5 ? 'wind' : 'upper'
  }
  if (counter && !charge) {
    s.live = false
    s.pose = 'guard'
  }
  if (s.move === 'downPower' && turningBlade(age)) s.live = false
  const path = track(s, age)
  if (!path) return false
  if (poseOnly) return true

  let [angle, length, h, x, radius, sweep] = path
  const air = ['aerial', 'forwardAir', 'backAir', 'upAir', 'dive'].includes(s.move) || (rise && s.beat !== 3)
  const wind = s.part === 0
  const recover = s.part === 3
  const rest = recover ? clamp((s.step - 12) / 4) : wind ? 1 - s.step / 3 : 0
  if (counter && !charge) {
    angle = 1.13 + 0.39 * clamp(age / 6)
    x = 33
    h = 36
  } else if (wind) {
    angle += Math.sign(sweep) * -0.33
    if (s.move === 'side') angle = 2.87
    if (counter) angle = 1.55
    if (!air && angle < 0) angle = Math.max(-0.04, angle)
  }
  if (rest) {
    const delta = 1.09 - angle
    angle += Math.atan2(Math.sin(delta), Math.cos(delta)) * rest
    h = mix(h, 48, rest)
    length = mix(length, 94, rest)
    x = mix(x, 10, rest)
  }
  const u = Math.cos(angle),
    v = Math.sin(angle)
  const X = x + s.dx,
    Y = s.dy - h
  const guardX = X + u * 29,
    guardY = Y - v * 29
  const blade = [guardX, guardY, X + u * length, Y - v * length, radius]
  const hilt = [guardX - 16 * v, guardY - 16 * u, guardX + 16 * v, guardY + 16 * u, 7]
  const strokes = [blade, hilt]
  const parts = ['blade', 'hilt']
  if (s.live) {
    s.strokes = strokes
    s.parts = parts
  }
  // A non-contact pose still shows the blade. Keep it out of collision and
  // hitbox overlays, including the pause between front and back cuts.
  s.bladePose = { strokes, parts, t: s.t, arc: s.live ? [X, Y, angle, length, sweep] : null }
  const scale = 116 / s.h
  const bend = low || s.beat === 3 ? -18 : counter || s.move === 'side' ? -11 : -4
  const lean = (s.move === 'dashAttack' || s.move === 'side' ? 13 : 0) + u * 12
  const weight = Math.sin(pi * s.t)
  const launch = rise && s.beat === 1
  const tuck = s.move === 'aerial' ? 15 * weight : 0
  s.joints = [
    lean,
    bend + 4 * weight,
    (x + 21 * u) * scale,
    (h + 21 * v) * scale,
    (x + 4 * u) * scale,
    (h + 4 * v) * scale,
    launch ? 32 : 25 + 10 * weight - tuck,
    air ? (launch ? 45 : 21 + 11 * u + tuck) : 4,
    -21 - (s.move === 'side' || s.move === 'dashAttack' ? 23 : 8) * weight + tuck,
    air ? (rise ? 6 : 20 - 9 * u + tuck) : 4,
  ].map(Math.round)
  return true
}
