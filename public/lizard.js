// Skeleton coordinates are in sprite pixels above the feet. Sample them
// once for both the painted limbs and the collision strokes.
const mix = (x, y, t) => x + (y - x) * t
function track(step, frames) {
  const i = frames.findIndex(([t]) => t >= step)
  if (i < 1) return frames[i === 0 ? 0 : frames.length - 1].slice(1)
  const previous = frames[i - 1],
    next = frames[i]
  const t = (step - previous[0]) / (next[0] - previous[0])
  return next.slice(1).map((v, j) => mix(previous[j + 1], v, t))
}
// Frame, shoulders x/y, palms x/y, toes x/y.
const clap = [
  [0, 0, 0, 31, 52, -23, 40, 20, 5, -17, 5],
  [2, -7, -3, 32, 91, 31, 15, 27, 6, -20, 5],
  [3, -4, -6, 49, 84, 50, 21, 32, 6, -22, 5],
  [4, 10, -10, 67, 62, 67, 44, 37, 5, -24, 5],
  [7, 14, -11, 70, 60, 70, 44, 40, 5, -23, 5],
  [12, 8, -8, 60, 58, 58, 38, 36, 5, -16, 5],
  [16, 0, 0, 30, 49, -19, 45, 23, 5, -17, 5],
]
const stomp = [
  [0, 0, -4, 33, 48, -15, 39, 24, 5, -15, 5],
  [2, -7, 5, 28, 75, -32, 44, 30, 49, -15, 5],
  [3, -6, 5, 19, 82, -41, 36, 40, 52, -18, 5],
  [4, 8, -15, 35, 37, -33, 66, 48, 4, -18, 5],
  [7, 11, -17, 40, 33, -31, 62, 50, 4, -17, 5],
  [12, 5, -7, 40, 47, -28, 55, 42, 5, -18, 5],
  [16, 0, 0, 29, 50, -27, 39, 26, 5, -18, 5],
]
const jet = [
  [0, 1, -9, 31, 54, -23, 41, 23, 7, -20, 7],
  [4, 6, 0, 46, 81, 17, 34, 25, 16, -15, 7],
  [7, 3, 1, 42, 94, 26, 37, 30, 22, -18, 6],
  [12, 5, -3, 39, 76, 20, 40, 23, 14, -14, 8],
  [16, 0, -2, 34, 44, -23, 34, 26, 9, -15, 7],
]
const cannon = [
  [0, 1, -3, 24, 32, -8, 33, 22, 5, -18, 5],
  [3, 4, -5, 51, 39, 20, 36, 26, 5, -24, 5],
  [4, -8, -8, 39, 38, 10, 34, 27, 5, -26, 5],
  [9, -2, -6, 46, 38, 18, 33, 30, 5, -24, 5],
  [12, 5, -4, 51, 39, 20, 37, 27, 5, -23, 5],
  [16, 0, 0, 35, 46, -22, 41, 24, 5, -17, 5],
]

export function lizardPose(s, a, age, poseOnly, air) {
  const { move, live } = s
  if (!['tilt', 'low', 'rise', 'special'].includes(move)) return false
  s.lizard = true
  s.pose = move === 'rise' ? 'air' : move === 'low' ? 'low' : 'strike'
  const unit = s.h / 116
  const trace = live && !poseOnly
  if (move === 'tilt') {
    s.joints = track(s.step, clap)
    if (trace) {
      const [, , fx, fy, bx, by] = s.joints
      const x = s.dx + unit * fx,
        y = -unit * fy
      s.strokes.push([x, y, s.dx + unit * bx, -unit * by, 17], [x - 26, y + 6, x + 13, y + 9, 15])
    }
  } else if (move === 'low') {
    s.falling = air && live
    if (s.falling) s.step = 17
    s.joints = s.falling ? [4, -2, 45, 64, -31, 74, 32, 4, -17, 24] : track(s.step, stomp)
    if (trace) {
      const x = s.joints[6] * unit,
        y = -s.joints[7] * unit
      s.strokes.push([x - 20, y - 12, x + 11, y, 20])
      if (!air) s.strokes.push([-45, -5, 129, -5, 16])
    }
  } else if (move === 'rise') {
    s.joints = track(s.step, jet)
    if (trace) {
      const [, , x, y] = s.joints
      s.strokes.push([0, -67, unit * x, -unit * y, 23])
    }
  } else {
    s.dx = 0
    s.charge = a.charge || 0
    s.sucking = !!a.charging && s.charge >= 0.23
    if (a.charging)
      s.step = s.sucking ? 10 + Math.round(s.charge * 2) : Math.min(7, Math.floor(s.charge * 44))
    s.joints = track(s.step, cannon)
  }
  return true
}
