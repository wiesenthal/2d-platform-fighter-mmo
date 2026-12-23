import { clinches } from './throws.js'
// Radius of the catch, lifting height, and four release reaches.
// Coordinates apply equally to a victim's path and the thrower's arms.
const arcs = [
  [49, 29, 111, 104, 153, 105], // kick off the palms
  [51, 34, 99, 117, 123, 81], // shoulder flip
  [61, 49, 95, 126, 147, 136], // hoist across shell
  [42, 14, 108, 94, 137, 68], // aerial partner
  [64, 31, 135, 91, 119, 83], // lever over the shaft
  [58, 57, 104, 135, 128, 143], // drag and pitch
  [76, 24, 116, 116, 167, 87], // magnetic suspension
  [44, 12, 123, 98, 151, 72], // jumping knee
]
export function gripPath(kind, aim, p) {
  const [r, h, f, b, u, d] = arcs[kind]
  const wind = Math.max(0, (p - 0.45) / 0.55)
  // Change where the weight lies during the turn, keeping release on frame 16.
  const t = [
    wind,
    wind ** 0.73,
    wind * wind,
    1 - (1 - wind) ** 2,
    wind ** 1.38,
    wind ** 2.5,
    0.5 - 0.5 * Math.cos(Math.PI * wind),
    wind ** 0.84,
  ][kind]
  const arc = Math.sin(t * Math.PI)
  const pull = r * p + [0, -14, 23, 32, 17, -32, 11, 29][kind] * arc
  const windup = [0, 23, 45, -12, 24, 14, 40, -19][kind] * arc
  switch (aim) {
    case 'back':
      return [pull - (b + r) * t, h * p + (u - 25) * arc + windup]
    case 'up':
      return [pull * (1 - 0.73 * t), h * p + (u - h) * t * t + windup]
    case 'down':
      return [pull + 14 * t, h * p * (1 - t) + d * arc]
    default:
      return [pull + (f - r) * t * t, h * p + (0.5 * h + 17) * arc + windup]
  }
}

export function gripPose(s, kind, a, weapon) {
  if (a.grip === 'pummel') {
    const [, , part, height] = clinches[weapon]
    const knee = part === 'heel' || part === 'skate'
    const phase = Math.sin((Math.PI * a.gripFrame) / 10)
    const strike = 12 + 45 * phase
    const fist = knee ? 25 : strike
    const lift = knee ? height * phase : 5
    s.joints = [
      Math.round(-9 + 20 * phase),
      -9,
      fist,
      knee ? 69 : height,
      41,
      57,
      knee ? strike : 24,
      lift,
      -23,
      5,
    ]
    s.pose = knee ? 'kick' : 'strike'
    s.grip = a.grip
    s.gripFrame = a.gripFrame
    s.live = a.gripFrame === 5
    if (s.live) {
      s.strokes.push([12, knee ? -26 : -49, strike, -height, 17])
      s.parts = [part]
    }
    return
  }
  const p = a.gripFrame / 16
  const [x, h] = gripPath(kind, a.grip, p)
  const t = Math.min(1, p * 3)
  const rear = a.grip === 'back'
  const slam = a.grip === 'down'
  const knee = kind === 0 || kind === 7 || kind === 3
  const X = Math.max(-55, Math.min(64, x))
  const Y = Math.min(98, 38 + h * 0.54)
  const lean = Math.sign(x) * (10 + Math.sin(p * Math.PI) * 4)
  const to = [lean, slam && p > 0.83 ? -17 : -5, X, Y + 6, X - 13, Y - 5, 21, 5, -23, 5]
  if (knee && a.grip === 'forward' && p > 0.45) {
    const kick = (p - 0.45) / 0.55
    to[0] = -kick * 15
    to[2] = 36 - 25 * kick
    to[4] = -32 * kick
    to[6] = 30 + 38 * kick
    to[7] = 28 + 33 * kick
  }
  const turn = Math.sin(p * Math.PI)
  const shove = Math.max(0, (p - 0.42) / 0.58)
  if (kind === 1) {
    to[0] -= turn * 21
    to[8] -= turn * 22
    to[5] -= turn * 14
    if (a.grip === 'forward' || rear) {
      const direction = rear ? -1 : 1
      to[0] -= direction * 11 * shove
      to[2] -= direction * 35 * shove
      to[4] -= direction * 36 * shove
      const foot = rear ? 8 : 6
      to[foot] = direction * (24 + 48 * shove)
      to[foot + 1] = 5 + 56 * shove
    } else if (slam) {
      to[0] += 17 * shove
      to[1] -= 9 * shove
      to[3] -= 21 * shove
      to[5] -= 17 * shove
    } else {
      to[7] += 36 * shove
      to[6] += 27 * shove
    }
  }
  if (kind === 2) {
    to[1] -= turn * 16
    to[6] += 13 * shove
    to[8] -= 17 * shove
    to[4] -= 19 * turn
  }
  if (kind === 3) {
    to[8] = -38 * turn
    to[9] += 42 * turn
    to[4] -= 22 * turn
  }
  if (kind === 4) {
    to[4] -= 35 * turn
    to[5] -= 19 * turn
    to[0] += shove * 11
    to[8] -= 14 * turn
  }
  if (kind === 5) {
    to[0] -= turn * 33
    to[1] -= turn * 15
    to[6] += 20 * turn
  }
  if (kind === 6) {
    to[2] = X * 0.75
    to[4] = X * 0.72
    to[3] -= turn * 20
    to[5] += turn * 22
    to[0] = -turn * 14
  }
  if (kind === 7) {
    to[1] -= turn * 9
    to[0] += turn * 12
    to[8] -= turn * 27
    to[9] += 26 * turn
  }
  if (rear && p > 0.72 && kind !== 1) to[8] = -37
  const reach = [9, -9, 62, 48, 53, 41, 24, 4, -21, 4]
  s.joints = to.map((v, j) => Math.round(reach[j] * (1 - t) + t * v))
  s.grip = a.grip
  s.gripFrame = a.gripFrame
  s.pose = 'strike'
  s.live = false
}
