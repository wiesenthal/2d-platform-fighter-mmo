// Contact is built in facing space, in pixels above the fighter's feet.
// Each segment carries its drawing instruction. The server and the viewer
// evaluate the same paths, including the gaps between separate attacks.
const pi = Math.PI
const reachPair = [-1, 1]
const double = (s, split = 0.5) => {
  s.beat = s.t < split ? 1 : 2
  return s.t < split ? s.t / split : (s.t - split) / (1 - split)
}
export function shellRoll(s) {
  const { move, t, dx, dy } = s
  const wave = Math.sin(t * pi)
  let h, r
  switch (move) {
    case 'dashAttack':
      h = 53
      r = 53 + 6 * wave
      break
    case 'aerial':
      h = 62 + 7 * wave
      r = 55
      break
    case 'dive':
      h = 35 - 19 * wave
      r = 54
      break
    case 'upPower':
      h = 53 + 70 * wave
      r = 63 * (1 + s.power * 0.25)
      break
    case 'rise':
      h = 59
      r = 64
      break
    case 'low':
      if (s.beat === 1) return
      h = 33
      r = 61
      break
    default:
      return
  }
  return [dx, dy - h, dx, dy - h, r]
}
export function strike(s, weapon, charge) {
  const { move, t } = s
  const wave = Math.sin(pi * t),
    turn = Math.cos(pi * t)
  const length = 1 + charge * 0.25
  const tool = (part, x, y, u, v, r) => {
    s.parts.push(part)
    s.strokes.push([x + s.dx, s.dy - y, u + s.dx, s.dy - v, r])
  }
  const swing = (part, x, y, a, len, r) => tool(part, x, y, x + len * Math.cos(a), y + len * Math.sin(a), r)
  const hit = (part, x, y, r) => tool(part, x, y, x, y, r)
  s.parts = []
  const m = move
  switch (weapon) {
    case 'fork': {
      switch (m) {
        case 'jab1':
          tool('pommel', 14, 51, 66 + 20 * wave, 51 - 8 * t, 16)
          break
        case 'jab2':
          tool('boot', 3, 31, 68 + 27 * wave, 28 + 36 * t, 15)
          tool('hilt', 22, 50, 48, 68 - 8 * t, 10)
          break
        default:
          return false
      }
      break
    }
    case 'shell': {
      const pose = (...values) => {
        s.joints = values.map(Math.round)
      }
      const rake = (x, h, angle, len, r = 20) => {
        const u = Math.cos(angle),
          v = Math.sin(angle)
        tool('scale', x, h, x + len * u, h + len * v, r)
        for (const i of [-1, 0, 1]) {
          const a = x + len * u - i * 14 * v,
            b = h + len * v + i * 14 * u
          tool('talon', a - 8 * u, b - 8 * v, a + 23 * u - 6 * i * v, b + 23 * v + 6 * i * u, 8)
        }
      }
      const wheel = () => {
        const [, Y, , , r] = s.roll,
          h = s.dy - Y
        hit('reef', 0, h, r)
        s.rotation = m === 'low' ? s.tick * 0.35 : m === 'rise' ? t * 5 * pi : 3 * pi * t
        for (let j = 0; j < 6; j++) {
          const a = (j / 3) * pi + s.rotation
          swing('spur', Math.cos(a) * r * 0.71, h + Math.sin(a) * r * 0.71, a, r * 0.44, 11)
        }
      }
      switch (m) {
        case 'jab1':
          pose(8, -6, 44 + 15 * wave, 48 + 7 * turn, -15, 55, 26, 4, -18, 4)
          rake(13, 65, 0.22 - 0.41 * t, 49 + 22 * wave, 18)
          break
        case 'jab2':
          pose(14, -10 + 8 * t, 16, 43, 49 + 14 * wave, 33 + 38 * t, 32, 4, -24, 4)
          rake(16, 52, -0.29 + 0.82 * t, 67 + 24 * wave, 23)
          break
        case 'side': {
          const reach = 80 + 28 * wave
          for (const d of reachPair) tool('scale', 13, 58 + d * 8, reach, 60 + d * (29 - 20 * t), 19)
          break
        }
        case 'tilt':
          pose(12 + 7 * wave, -11, 46 + 22 * wave, 45, -17 - 14 * wave, 46, 28, 4, -27, 4)
          rake(22, 60, 0.035 - 0.12 * t, 72 + 28 * wave, 25)
          break
        case 'upTilt': {
          const angle = 0.07 + 2.88 * t
          pose(14 * turn, -11 + 9 * wave, 54 * turn, 54 + 42 * wave, -22 * turn, 32, 22, 4, -24, 4)
          rake(7 * turn, 63, angle, 74 + 16 * wave)
          s.arc = [7 * turn, -63, angle, 99 + 16 * wave, Math.min(0.78, 2.88 * t)]
          break
        }
        case 'sweep': {
          const u = double(s)
          const reach = Math.sin(pi * u)
          const far = s.beat === 2
          const fist = 38 + 24 * reach
          pose(15, -18, far ? 8 : fist, far ? 51 : 16, far ? fist : -28, far ? 17 : 46, 27, 4, -27, 4)
          rake(17, 25, 0.08 - 0.16 * u, (far ? 73 : 55) + 26 * reach, 17)
          break
        }
        case 'dashAttack':
          wheel()
          break
        case 'aerial':
          s.beat = 1 + Math.min(2, Math.floor(3 * t))
          for (const d of reachPair) rake(0, 61, (d === 1 ? 0 : pi) + 3 * pi * t, 71 + 20 * wave, 16)
          wheel()
          break
        case 'forwardAir': {
          const angle = 1.08 - 2.19 * t
          pose(6 + 13 * wave, -8, 27 + 39 * wave, 93 - 81 * t, -32, 44 + 27 * t, 31, 22, -24, 12 + 12 * t)
          rake(15, 76, angle, 84 + 26 * wave, 24)
          s.arc = [s.dx + 15, -76, angle, 108 + 26 * wave, -Math.min(0.84, 2.19 * t)]
          break
        }
        case 'backAir':
        case 'power': {
          const back = m === 'backAir'
          const dir = back ? -1 : 1
          const end = (back ? 70 + 41 * wave : (81 + 39 * wave) * length) * dir
          const h = back ? 50 + 15 * t : 52 - 21 * t
          pose(
            -dir * (9 + 8 * wave),
            -7,
            -dir * 9,
            67,
            -dir * 36,
            48,
            dir * (32 + 24 * wave),
            h * 0.8 + 5,
            dir * (28 + 26 * wave),
            h * 0.8 - 12,
          )
          for (const d of reachPair) {
            const y = h + d * 14
            tool('scale', dir * 19, 38 + d * 9, end - dir * 17, y, 17)
            tool('fin', end - dir * 23, y, end, y + d * 2, 20)
          }
          break
        }
        case 'upAir':
          pose(7 * turn, -15 + 16 * wave, 39, 55 - 30 * wave, -36, 46 - 25 * wave, 14, 23 - 19 * wave, -18, 9)
          tool('crest', 12 * turn, 105 + 15 * wave, 16 * turn, 118 + 27 * wave, 30)
          break
        case 'dive':
          wheel()
          swing('spur', 0, 3, -pi / 2, 51, 18)
          break
        case 'upPower':
          wheel()
          break
        case 'downPower': {
          const u = double(s)
          const dir = s.beat === 1 ? 1 : -1
          const sweep = Math.sin(u * pi)
          pose(dir * 12, -18, dir * (36 + 21 * sweep), 45 - 26 * u, -dir * 24, 32, 28, 4, -23, 4)
          rake(13 * dir, 30, (dir === 1 ? 0 : pi) + dir * (0.46 - 0.62 * u), (74 + 34 * sweep) * length, 25)
          break
        }
        case 'rise':
          s.beat = t < 0.32 ? 1 : t < 0.68 ? 2 : 3
          wheel()
          for (const d of reachPair) {
            const a = s.rotation + (d === 1 ? 0 : pi)
            swing('spur', 47 * Math.cos(a), 59 + 47 * Math.sin(a), a, 35 + 14 * charge, 14)
          }
          break
        case 'low':
          if (s.beat === 1) {
            const lift = (s.tick - 4) / 8
            pose(
              14 - 12 * lift,
              -19 + 19 * lift,
              53 - 31 * lift,
              13 + 77 * lift,
              13,
              37 + 56 * lift,
              27,
              17,
              -20,
              6,
            )
            rake(14, 23 + 45 * lift, -0.43 + 1.93 * lift, 71, 21)
          } else wheel()
          break
        default:
          return false
      }
      break
    }
    case 'silk': {
      // A trailing loop swings wide, then closes over the leading ankle.
      const thread = (x, y, u, v, bend) => {
        const a = (x + u) / 2 - (v - y) * bend,
          b = (y + v) / 2 + (u - x) * bend
        tool('silk', x, y, a, b, 9)
        tool('silk', a, b, u, v, 11)
        hit('needle', u, v, 13)
      }
      const heel = (x, y) => {
        tool('heel', 5, 36, x, y, 14)
        thread(-11, 48, x, y, 0.18 + 0.26 * turn)
      }
      switch (m) {
        case 'jab1':
          thread(7, 59, 82 + 20 * wave, 70 - 17 * t, 0.18)
          break
        case 'jab2':
          heel(87 + 16 * wave, 25 + 53 * t)
          break
        case 'jab3':
          heel(81 + 39 * wave, 33 + 64 * t)
          break
        case 'tilt':
          thread(6, 48, 146 - 106 * t * t, 37 + 37 * wave, -0.37 * turn)
          break
        case 'upTilt':
          thread(0, 52, -91 + 203 * t, 65 + 96 * wave, 0.32 * turn)
          break
        case 'sweep':
          thread(13, 33, 181 - 149 * t, 17 + 7 * wave, -0.17)
          break
        case 'dashAttack':
          heel(85 + 28 * wave, 19 + 103 * t * t)
          break
        case 'aerial':
          heel(89 * turn, 51 + 65 * wave)
          thread(-4, 41, -79 * turn, 45 - 68 * wave, -0.21)
          break
        case 'forwardAir': {
          const u = double(s, 0.54)
          heel(74 + Math.sin(u * pi) * 41, s.beat === 1 ? 45 + 18 * u : 28 + 62 * u)
          break
        }
        case 'backAir':
          heel(-118 + 42 * t, 50 + 31 * turn)
          break
        case 'upAir':
          heel(66 * turn, 117 + 52 * wave)
          break
        case 'dive':
          thread(13, 31, 119 * turn, -37 - 86 * wave, -0.15)
          break
        case 'power':
          thread(0, 42, 202 * length * (0.69 + 0.31 * wave), 34 + 81 * t, 0.34 * turn)
          thread(24, 51, 170 * length, 44, -0.12)
          break
        case 'upPower':
          for (const d of reachPair) thread(d * 8, 40, d * (98 - 89 * t), 48 + 155 * t * length, 0.57 * d)
          break
        case 'downPower':
          for (const d of reachPair)
            thread(d * 7, 32, d * (102 + 44 * d * turn) * length, 19 + 21 * wave, d * 0.12)
          break
        case 'rise':
          for (const d of reachPair)
            thread(0, 42, d * 104 * Math.cos(3 * pi * t), 74 + d * 42 * Math.sin(3 * pi * t), 0.43 * d)
          break
        case 'side':
          heel(115 + 38 * wave, 33 + 78 * t)
          break
        default:
          return false
      }
      break
    }
    case 'arrow': {
      // Thin haft, wide hook on the cutting edge. The axe has a shorter handle.
      const point = (x, y, u, v, axe = false) => {
        const a = Math.atan2(v - y, u - x)
        tool('haft', x, y, u, v, axe ? 10 : 6)
        if (axe) {
          const dx = 32 * Math.sin(a),
            dy = 32 * Math.cos(a)
          tool('axe', u + dx, v - dy, u - dx, v + dy, 21)
        } else {
          swing('point', u - 19 * Math.cos(a), v - 19 * Math.sin(a), a, 39, 14)
        }
      }
      switch (m) {
        case 'jab1':
          point(19, 50, 82 + 19 * wave, 63 - 20 * t)
          break
        case 'jab2':
          tool('boot', 11, 28, 72 + 26 * wave, 28 + 19 * t, 16)
          break
        case 'jab3':
          point(5, 41, 131 + 64 * wave, 64 - 20 * turn)
          break
        case 'tilt':
          point(-27, 52, 174 + 89 * wave, 60 - 11 * t)
          break
        case 'upTilt':
          point(14, 9, 100 - 93 * t, 47 + 150 * Math.sin(t * pi * 0.61))
          break
        case 'sweep':
          point(4, 33, 151 + 55 * wave, 12 + 15 * t)
          break
        case 'dashAttack':
          point(7, 40, 205 - 117 * t, 52 + 55 * t)
          break
        case 'aerial': {
          const a = 2 * pi * t
          tool('bow', -15, 46, 121 * Math.cos(a), 52 + 87 * Math.sin(a), 16)
          tool('bow', 15, 58, -121 * Math.cos(a), 52 - 87 * Math.sin(a), 16)
          break
        }
        case 'forwardAir':
          point(-16, 56, 147 + 96 * wave, 61 - 31 * t)
          break
        case 'backAir':
          point(29, 47, -205 - 52 * wave, 57 + 19 * turn)
          break
        case 'upAir':
          point(3, 77, 23 * turn, 229 - 86 * t * t)
          break
        case 'dive':
          point(-7, 35, 23 * turn, -103 - 41 * wave, true)
          break
        case 'power':
          point(-13, 48, (182 + 98 * wave) * length, 62 - 14 * t)
          break
        case 'upPower':
          point(2, 33, 113 * turn, 85 + 113 * wave * length, true)
          break
        case 'downPower':
          for (const d of reachPair) {
            const x = d * (35 + 163 * t) * length
            tool('root', x, 3, x + 23 * d, 59 + 80 * wave, 18)
            swing('root', x, 11, pi / 2 + 0.59 * d, 39 + 19 * wave, 13)
          }
          break
        case 'low':
          point(12, 65, 18 + 181 * Math.sin(t * pi * 0.7), 165 - 151 * Math.min(1, t * 1.61), true)
          break
        case 'rise':
          point(4, 48, 16 + 156 * t * t, 232 - 138 * t * t)
          break
        default:
          return false
      }
      break
    }
    case 'stone': {
      const punch = (x, y, r = 26, hand = 0) => {
        tool('stone', hand, 57, x * 0.85, y, r * 0.73)
        hit('knuckle', x, y, r)
        swing('shard', x * 0.75, y + 11, 1.95, 23, 10)
      }
      const cleaver = (a, length) => {
        const x = 18 + Math.cos(a) * length,
          y = 51 + Math.sin(a) * length
        tool('cleaver', 16, 51, x, y, 25)
        swing('shard', x, y, a + pi * 0.55, 37, 17)
        swing('shard', x, y, a - pi * 0.5, 16, 13)
      }
      switch (m) {
        case 'jab1':
          punch(71 + 16 * wave, 61 - 23 * t, 21)
          break
        case 'jab2':
          punch(74 + 29 * wave, 39 + 44 * t, 24, -17)
          break
        case 'jab3':
          punch(92 + 34 * wave, 87 - 49 * t, 34)
          break
        case 'tilt': {
          const u = double(s)
          if (s.beat === 1) punch(91 + 25 * Math.sin(pi * u), 37 + 11 * u, 23)
          else punch(90 + 37 * Math.sin(pi * u), 58 + 45 * u, 31, -15)
          break
        }
        case 'upTilt':
          punch(90 - 61 * t, 49 + 117 * t * t, 33)
          break
        case 'sweep':
          tool('stone', -7, 26, 154 - 64 * t, 18, 19)
          hit('knuckle', 140 - 66 * t, 23, 24)
          break
        case 'dashAttack':
          punch(52 + 34 * t, 58 + 29 * t, 42)
          break
        case 'aerial':
          punch(65 * turn, 46 - 61 * t, 36)
          punch(-64 * turn, 74 - 66 * t, 29)
          break
        case 'forwardAir':
          punch(111 - 40 * t, 47 + 99 * t, 31)
          break
        case 'backAir':
          punch(-85 - 48 * wave, 64 + 19 * turn, 32)
          break
        case 'upAir':
          cleaver(0.31 + 2.67 * t, 136 + 16 * wave)
          break
        case 'dive':
          for (const d of reachPair) punch(d * (62 - 45 * wave), 34 - 103 * Math.sin(pi * 0.75 * t), 26)
          break
        case 'power':
          cleaver(1.35 - 1.48 * t * t, 179 * length)
          break
        case 'upPower':
          punch(69 - 58 * t, 79 + 116 * wave * length, 44)
          swing('shard', -14, 30, 2.05, 79 + 70 * wave, 28)
          break
        case 'downPower': {
          const u = double(s)
          for (const d of reachPair) {
            const x = d * (s.beat === 1 ? 37 + 67 * u : 94 + 113 * u) * length
            tool('shard', x, 6, x + 22 * d, 44 + 49 * Math.sin(pi * u), 26)
            tool('fault', 0, 6, x, 9, 15)
          }
          break
        }
        case 'low':
          tool('stone', -3, 21, 103 + 63 * wave, 24, 23)
          hit('knuckle', 110 + 53 * wave, 29, 32)
          break
        case 'rise':
          punch(62 - 28 * t, 84 + 81 * wave, 37)
          break
        default:
          return false
      }
      break
    }
    case 'magnet': {
      const piston = (x, y, r = 14, base = 4) => {
        const a = Math.atan2(y - 49, x - base)
        tool('strut', base, 49, x, y, 10)
        for (const d of reachPair) {
          const u = x - Math.sin(a) * r * d,
            v = y + Math.cos(a) * r * d
          swing('clamp', u, v, a, 24, r * 0.72)
        }
      }
      const jet = (x, y, dx, dy, r) => {
        tool('jet', x, y, x + dx, y + dy, r)
        for (const d of reachPair)
          tool('arc', x, y, x + dx * 0.8 + d * dy * 0.29, y + dy * 0.8 - d * dx * 0.29, r * 0.51)
      }
      switch (m) {
        case 'jab1':
          piston(60 + 16 * wave, 72 - 19 * t)
          break
        case 'jab2':
          piston(75 + 14 * wave, 45 + 12 * t, 13, -11)
          break
        case 'jab3':
          jet(12, 54, 132 - 21 * t, 13 * turn, 22)
          break
        case 'tilt': {
          const u = double(s)
          piston(s.beat === 1 ? 61 + 62 * u : 135 - 71 * u, s.beat === 1 ? 30 + 9 * u : 67 - 11 * u, 19)
          break
        }
        case 'upTilt':
          piston(102 * turn, 63 + 84 * wave, 19)
          break
        case 'sweep':
          tool('strut', 0, 45, 20, 16, 11)
          tool('clamp', 13, 15, 124 + 21 * wave, 15, 14)
          break
        case 'dashAttack':
          piston(56 + 45 * wave, 41, 22)
          jet(-8, 25, -62 * t, 0, 11)
          break
        case 'aerial':
          for (const d of reachPair)
            piston(d * 104 * Math.cos(pi * 2 * t), 53 + 74 * d * Math.sin(pi * 2 * t), 14, d * 7)
          break
        case 'forwardAir':
          piston(142 - 89 * t, 24 + 56 * t, 19)
          break
        case 'backAir':
          jet(-13, 41, -133 - 42 * wave, 24 * turn, 27)
          break
        case 'upAir':
          for (const d of reachPair) piston(d * (39 + 31 * turn), 110 + 39 * wave, 14, d * 6)
          break
        case 'dive':
          jet(0, 14, 10 * turn, -89 - 41 * wave, 26)
          break
        case 'power':
          for (const d of reachPair) piston((164 - 58 * t) * length, 53 + d * (32 - 18 * wave), 17)
          break
        case 'upPower':
          jet(0, 69, 11 * turn, (138 + 29 * wave) * length, 32)
          for (const d of reachPair) piston(d * (74 - 55 * t), 42 + 94 * t, 16, d * 11)
          break
        case 'downPower':
          for (const d of reachPair) piston(d * (146 - 97 * t) * length, 21, 20, d * 25)
          break
        case 'rise':
          for (const d of reachPair) {
            piston(d * 55, 41 + 21 * wave, 13)
            jet(d * 15, 16, d * 19, -58 - 29 * wave, 15)
          }
          break
        default:
          return false
      }
      break
    }
    case 'thruster': {
      const skate = (x, y, r = 16) => {
        tool('greave', 0, 34, x * 0.7, 30 + (y - 30) * 0.72, r * 0.76)
        tool('skate', x * 0.64, 30 + (y - 30) * 0.62, x, y, r)
        const a = Math.atan2(y - 30, x)
        swing('trail', x * 0.55, y * 0.7 + 22, a + 0.24, 32, r * 0.37)
      }
      const elbow = (x, y) => {
        tool('glove', 12, 55, x, y, 17)
        swing('trail', 29, 56, 0.63, 49, 8)
      }
      switch (m) {
        case 'jab1':
          elbow(68 + 22 * wave, 64 - 11 * t)
          break
        case 'jab2':
          elbow(98 - 29 * t, 45 + 37 * wave)
          break
        case 'jab3':
          skate(97 + 20 * wave, 32 + 34 * t)
          break
        case 'tilt':
          skate(101 - 18 * t, 19 + 84 * t, 19)
          break
        case 'upTilt':
          skate(66 * turn, 56 + 72 * wave, 21)
          break
        case 'sweep':
          skate(134 - 42 * t, 12 + 14 * t, 14)
          break
        case 'dashAttack':
          elbow(51 + 31 * wave, 59 + 13 * t)
          break
        case 'aerial':
          skate(82 * turn, 41 + 32 * wave)
          skate(-76 * turn, 47 - 27 * wave, 13)
          break
        case 'forwardAir':
          skate(84 + 25 * wave, 43 + 16 * turn, 22)
          break
        case 'backAir':
          skate(-103 - 25 * wave, 51 + 38 * t, 18)
          break
        case 'upAir':
          skate(99 * turn + 22, 66 + 89 * wave)
          break
        case 'dive':
          skate(41 - 24 * t, -58 - 36 * wave, 20)
          break
        case 'power':
          skate((127 + 34 * wave) * length, 42 + 44 * t, 23)
          break
        case 'upPower':
          skate(89 * turn, 47 + 111 * wave * length, 22)
          break
        case 'downPower':
          skate((t < 0.5 ? 1 : -1) * (116 + 24 * Math.abs(Math.sin(2 * t * pi))) * length, 25 - 12 * turn, 18)
          break
        case 'low':
          skate(110 + 36 * wave, 19 + 88 * t, 19)
          break
        case 'rise':
          elbow(67 + 35 * wave, 97 - 37 * t)
          break
        default:
          return false
      }
      break
    }
    default:
      return false
  }
  return true
}
