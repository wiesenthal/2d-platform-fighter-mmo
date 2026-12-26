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
  if (!['tilt', 'low', 'rise', 'special'].includes(move)) return strike(s, a, poseOnly)
  s.lizard = true
  s.pose = move === 'rise' ? 'air' : move === 'low' ? 'low' : 'strike'
  const unit = s.h / 116
  const trace = live && !poseOnly
  if (move === 'tilt') {
    s.joints = track(s.step, clap)
    if (s.angle) {
      const lift = -s.angle * 32 * Math.min(1, s.step / 4, (16 - s.step) / 4)
      for (const index of [3, 5]) s.joints[index] += lift
      s.joints[1] += lift * 0.22
    }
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

// Windup, first contact, extension, and follow-through for individual attacks.
// The joint order matches the four specials above.
// prettier-ignore
const swings={
 jab1:[[-5,-4,15,65,-30,46,18,4,-19,4],[8,-5,56,55,-16,44,26,5,-24,4],[11,-7,63,56,-22,51,30,4,-24,4],[4,-5,43,47,-7,56,29,4,-19,4]],
 jab2:[[3,-8,31,45,-13,62,24,4,-18,4],[8,-9,18,34,58,45,31,4,-27,4],[6,0,20,50,66,64,36,4,-22,4],[1,0,16,62,41,80,29,4,-15,4]],
 jab3:[[-6,0,24,62,-29,45,31,39,-8,4],[-14,-6,13,75,-35,40,57,45,-8,5],[-17,-7,-2,74,-48,33,68,64,-14,4],[-9,-3,32,66,-37,31,44,47,-12,5]],
 upTilt:[[-6,-15,29,18,-27,41,31,4,-24,5],[12,-9,59,53,-26,41,34,4,-26,4],[6,2,24,99,-37,35,27,4,-17,4],[-9,4,-17,99,27,31,20,5,-22,4]],
 sweep:[[-7,-9,28,68,-36,40,22,41,-18,4],[0,-15,29,68,-41,52,45,22,-26,4],[9,-19,48,52,-27,68,57,5,-33,4],[15,-15,44,32,-19,48,53,4,-24,4]],
 dashAttack:[[-6,-13,29,57,-30,52,29,4,-26,7],[14,-15,42,49,29,36,28,17,-41,11],[21,-21,47,45,30,33,-12,16,-45,14],[14,-17,37,37,19,32,34,4,-34,5]],
 aerial:[[1,-8,24,71,-23,73,21,27,-22,23],[-12,0,-29,86,-47,61,18,16,-19,12],[-14,3,-35,77,-51,42,16,13,-26,7],[-6,-5,-15,76,-39,54,26,19,-20,13]],
 forwardAir:[[0,-7,25,65,18,40,22,32,-5,26],[-14,-4,18,69,-36,50,51,41,44,23],[-21,-11,-5,71,-44,38,68,54,61,35],[-10,-7,14,47,-28,60,48,22,43,5]],
 backAir:[[13,1,37,68,7,89,24,16,-6,28],[-5,2,35,39,-53,80,37,21,-8,28],[-13,-5,24,59,-68,44,33,10,-6,18],[-7,-7,30,71,-55,11,26,13,-4,27]],
 upAir:[[0,-14,25,30,-21,28,28,25,-20,32],[-3,3,32,32,-26,38,20,15,-10,11],[0,5,41,28,-39,29,12,5,-16,5],[3,2,34,41,-25,44,27,17,-24,19]],
 dive:[[-8,-16,23,53,-28,48,36,48,13,42],[-7,4,42,70,-41,64,11,5,-11,19],[-9,6,39,76,-43,68,7,3,-14,10],[-7,1,38,66,-35,65,15,6,-8,18]],
 power:[[-11,-11,-39,54,35,64,30,4,-26,4],[14,-8,56,52,-27,32,38,5,-26,4],[17,-9,67,49,-32,53,42,5,-26,4],[13,-6,54,44,-18,56,37,4,-19,4]],
 upPower:[[1,-18,36,26,-17,26,24,5,-22,4],[8,0,49,65,-26,74,26,7,-14,6],[2,6,23,101,-21,99,16,5,-14,4],[16,-17,49,13,25,18,38,4,-19,5]],
 downPower:[[0,5,36,94,-29,89,17,12,-17,14],[1,-8,45,52,-40,56,41,18,-39,18],[2,-23,55,17,-51,14,44,5,-39,5],[0,-18,48,24,-40,26,38,4,-32,4]],
 follow:[[-4,-7,21,55,-36,49,21,5,-22,4],[-9,-4,47,43,-39,47,28,5,-22,5],[0,-11,55,72,-14,26,31,5,-23,5],[8,1,28,96,-32,31,22,4,-18,4]],
}
const stand = [0, 0, 29, 48, -23, 38, 17, 4, -18, 4]
const float = [0, 2, 26, 65, -26, 49, 19, 26, -14, 6]
for (const [name, keys] of Object.entries(swings)) {
  const rest = ['aerial', 'forwardAir', 'backAir', 'upAir', 'dive'].includes(name) ? float : stand
  swings[name] = [[0, ...rest], ...[3, 4, 8, 12].map((frame, i) => [frame, ...keys[i]]), [16, ...rest]]
}
function strike(s, a, poseOnly) {
  const { move, step, t } = s
  const frames = swings[move]
  if (!frames) return false
  s.lizard = true
  s.pose = 'strike'
  s.joints = track(step, frames)
  const u = s.h / 116
  const charge = Math.round((a.charge || 0) * 100) / 100
  if (move === 'upPower') s.dy = step < 4 ? 0 : -Math.round(46 * Math.sin(Math.min(1, t * 1.33) * Math.PI))
  if (move === 'downPower') s.dy = step <= 3 ? -6 * step : step <= 6 ? -6 * (6 - step) : 0
  if (!s.live || poseOnly) return true
  const [x, y, fx, fy, bx, by, toe, ty, heel, hy] = s.joints
  const x0 = s.dx,
    y0 = s.dy
  const push = (ax, ay, ex, ey, r) => s.strokes.push([x0 + ax * u, y0 - ay * u, x0 + ex * u, y0 - ey * u, r])
  switch (move) {
    case 'jab1':
      push(17, 51, fx + 9, fy, 14)
      break
    case 'jab2':
      push(x, 53, bx + 8, by, 16)
      break
    case 'jab3':
      push(12, 35, toe + 12, ty, 21)
      break
    case 'upTilt':
      push(x + 12, y + 57, fx, fy, 19)
      push(fx, fy, fx - 22, fy + 18, 22)
      break
    case 'sweep':
      push(10, 25, toe + 15, ty, 17)
      break
    case 'dashAttack':
      push(-17, 31, x + 20, 37, 35)
      push(fx, fy, fx + 15, fy - 8, 22)
      break
    case 'aerial':
      push(6, 44, 32 - 8 * t, 41, 39 - 5 * t)
      break
    case 'forwardAir':
      push(2, 36, toe + 11, ty, 20)
      push(5, 25, heel + 9, hy, 17)
      break
    case 'backAir':
      push(x - 12, 57, bx - 13, by, 21)
      push(bx, by + 9, bx - 22, by - 8, 24)
      break
    case 'upAir':
      push(-22, 88, 25, 93, 24)
      push(0, 94, 2, 117, 19)
      break
    case 'dive':
      push(heel, hy + 8, heel - 2, hy - 21, 15)
      push(toe, ty + 9, toe + 6, ty - 34 + 11 * t, 18)
      break
    case 'power':
      push(x + 18, 45, fx, fy, 22)
      push(fx, fy, fx + 40 + charge * 21, fy, 33 + charge * 8)
      break
    case 'upPower':
      if (t < 0.68) {
        push(-28, 77, 45, 82, 32)
        push(bx, by + 16, fx, fy + 17, 31)
      } else push(8, 51, fx + 51, fy, 33)
      break
    case 'downPower': {
      const reach = 58 + Math.min(1, t * 1.84) * (75 + 26 * charge)
      push(-40, 35, 40, 35, 37)
      if (step >= 6) for (const side of [-1, 1]) push(side * 22, 9, side * reach, 6, 23)
      break
    }
  }
  return true
}
