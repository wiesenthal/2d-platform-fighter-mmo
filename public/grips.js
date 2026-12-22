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
  const t = Math.max(0, (p - 0.45) / 0.55)
  const arc = Math.sin(t * Math.PI)
  const pull = r * p
  switch (aim) {
    case 'back':
      return [pull - (b + r) * t, h * p + (u - 25) * arc]
    case 'up':
      return [pull * (1 - 0.73 * t), h * p + (u - h) * t * t]
    case 'down':
      return [pull + 14 * t, h * p * (1 - t) + d * arc]
    default:
      return [pull + (f - r) * t * t, h * p + (0.5 * h + 17) * arc]
  }
}

export function gripPose(s, kind, a) {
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
  if (rear && p > 0.72) to[8] = -37
  const reach = [9, -9, 62, 48, 53, 41, 24, 4, -21, 4]
  s.joints = to.map((v, j) => Math.round(reach[j] * (1 - t) + t * v))
  s.grip = a.grip
  s.gripFrame = a.gripFrame
  s.pose = 'strike'
  s.live = false
}
