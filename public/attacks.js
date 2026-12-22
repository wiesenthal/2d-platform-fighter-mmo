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
      h = 21 - 18 * wave
      r = 54
      break
    case 'upPower':
      h = 82 + 44 * wave
      r = 63 * (1 + s.power * 0.25)
      break
    case 'rise':
      h = 59
      r = 64
      break
    case 'low':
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
      // A long, two-handed blade. The guard and the point describe separate arcs.
      const blade = (a, len, h = 57, x = 10, r = 16) => {
        const u = Math.cos(a),
          v = Math.sin(a)
        const X = x + u * 26,
          Y = h + v * 26
        tool('blade', X, Y, x + u * len, h + v * len, r)
        tool('hilt', X - 14 * v, Y + 14 * u, X + 14 * v, Y - 14 * u, 6)
      }
      switch (m) {
        case 'jab1':
          tool('pommel', 14, 51, 66 + 20 * wave, 51 - 8 * t, 16)
          break
        case 'jab2':
          tool('boot', 3, 31, 68 + 27 * wave, 28 + 36 * t, 15)
          tool('hilt', 22, 50, 48, 68 - 8 * t, 10)
          break
        case 'jab3':
          blade(-0.23 + 1.18 * t, 131 + 47 * wave, 42)
          break
        case 'tilt':
          blade(0.22 - 0.42 * t, 145 + 46 * wave, 54)
          break
        case 'upTilt':
          blade(0.04 + pi * 0.99 * t, 128 + 44 * wave, 47)
          break
        case 'sweep':
          blade(-0.03 + 0.28 * t * t, 120 + 52 * wave, 15, 7, 12)
          break
        case 'dashAttack':
          blade(-0.29 + 1.89 * t, 127 + 33 * wave, 49, 4, 20)
          break
        case 'aerial':
          blade(-0.43 + pi * 1.27 * t, 142 + 13 * wave, 61, 2)
          break
        case 'forwardAir':
          blade(1.26 - 2.07 * t, 162 + 24 * wave, 63)
          break
        case 'backAir':
          blade(pi + 0.41 - 1.31 * t, 134 + 52 * wave, 58, -13, 19)
          break
        case 'upAir':
          blade(0.38 + 2.49 * t, 154 - 19 * wave, 74, 0, 20)
          break
        case 'dive':
          blade(-1.35 - 0.34 * t, 111 + 66 * wave, 30, 5, 18)
          break
        case 'power':
          blade(1.38 - 1.56 * Math.pow(t, 0.81), 207 * length, 48, 10, 24)
          break
        case 'upPower':
          blade(-0.13 + 3.45 * t, 193 * length, 53, 0, 22)
          break
        case 'downPower': {
          const q = t < 0.5 ? t * 2 : (t - 0.5) * 2
          blade(
            t < 0.5 ? -0.02 + 0.24 * q : pi - 0.22 + 0.21 * q,
            (151 + 35 * Math.sin(q * pi)) * length,
            21,
            0,
            18,
          )
          break
        }
        case 'side':
          blade(-0.27 + 1.45 * t, 154 * length + 89 * charge, 48, 9, 21)
          break
        case 'rise':
          blade(-0.29 + 4.39 * t, 156 + 39 * wave, 42, 2, 20)
          break
        default:
          return false
      }
      break
    }
    case 'shell': {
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
        for (let j = 0; j < 6; j++) {
          const a = (j / 3 + 3 * t) * pi
          swing('spur', Math.cos(a) * r * 0.71, h + Math.sin(a) * r * 0.71, a, r * 0.44, 11)
        }
      }
      switch (m) {
        case 'jab1':
          rake(8, 63, 0.35 - 0.51 * t, 62 + 14 * wave)
          break
        case 'jab2':
          rake(6, 49, -0.25 + 0.72 * t, 65 + 17 * wave)
          break
        case 'jab3':
          rake(27, 42, -0.18 + 1.37 * t, 73 + 26 * wave, 25)
          break
        case 'tilt':
          rake(21, 55, -0.26 + 0.94 * t * t, 81 + 19 * wave, 25)
          break
        case 'upTilt':
          for (const d of reachPair)
            rake(6 * d, 65, d === 1 ? 0.18 + 1.45 * t : pi - 0.18 - 1.45 * t, 76 + 21 * wave)
          break
        case 'sweep':
          for (const d of reachPair)
            rake(0, 22, d === 1 ? 0.06 * t : pi - 0.22 * t, (d === 1 ? 72 : 47) + 21 * wave, 17)
          break
        case 'dashAttack':
          wheel()
          break
        case 'aerial':
          wheel()
          for (const d of reachPair)
            rake(0, 59, d === 1 ? -0.33 * turn : pi - 0.33 * turn, 71 + 21 * wave, 15)
          break
        case 'forwardAir':
          rake(16, 83, 0.64 - 1.75 * t, 83 + 31 * wave, 23)
          break
        case 'backAir':
          hit('reef', -32 - 36 * wave, 67 + 11 * t, 53)
          swing('spur', -85, 68, pi - 0.35 * t, 34 * wave, 15)
          break
        case 'upAir':
          hit('reef', 2, 90 + 34 * wave, 54)
          for (const d of reachPair) swing('spur', d * 27, 106 + 38 * wave, pi / 2 + d * 0.45, 44, 15)
          break
        case 'dive':
          wheel()
          swing('spur', 0, -18, -pi / 2, 46, 18)
          break
        case 'power':
          for (const d of reachPair)
            rake(10, 67 + d * 12, d * (0.54 - 0.55 * wave), 105 * length + 18 * wave, 24)
          break
        case 'upPower':
          wheel()
          break
        case 'downPower':
          for (const d of reachPair)
            rake(10 * d, 28, d === 1 ? 0.53 * (1 - t) : pi - 0.53 * (1 - t), (93 + 15 * wave) * length, 26)
          break
        case 'rise':
          double(s)
          wheel()
          break
        case 'low':
          wheel()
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
