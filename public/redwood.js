// Archera's gear is measured in world units, facing right, above the feet.
// The visible weapon, both hands and each active capsule use the same path.
const pi = Math.PI
const bound = (x) => Math.min(1, Math.max(0, x))
const mix = (a, b, t) => a + (b - a) * t
export const timberFrontEnd = 22,
  timberBackStart = 29
export const timberTurn = (age) => age > timberFrontEnd && age < timberBackStart

// Find a point a little inside a real platform. The map also includes lookouts
// built by players. Prefer the nearest shelf on the chosen side.
export function canopyPin(world, f, dir) {
  let pin,
    cost = Infinity
  const forward = dir || f.face
  for (const d of dir ? [168, 114, 60, 0] : [0, 66, -66, 132, -132]) {
    const x = f.x + forward * d
    for (const [l, r, y] of world.floor(x, f.y - 310)) {
      const rise = f.y - y
      if (rise < 126 || rise > 510) continue
      const inset = Math.min(29, (r - l) / 2)
      const u = Math.max(l + inset, Math.min(r - inset, x))
      const distance = rise + Math.abs(u - f.x - (dir ? dir * 128 : 0)) * 1.4
      if (distance < cost) {
        pin = [Math.round(u), Math.round(y)]
        cost = distance
      }
    }
  }
  return pin
}

export function redwoodPose(s, f, a, age, charge, poseOnly) {
  const { move: m, t, dx, dy } = s
  if (m === 'grab' || m === 'follow') return false
  const wind = s.part === 0,
    recoil = s.part === 3
  const lift = Math.sin(pi * t)
  const prep = wind ? bound(age / Math.max(1, Math.ceil(60 * a.delay))) : 1
  const recovery = recoil ? bound((s.step - 12) * 0.25) : 0
  const air = f.ground < 0
  const { pin, angle = 0, land = false, catchAt } = a.detail || {}
  if (catchAt && age > catchAt) {
    s.live = false
    s.part = 3
  }
  if (m === 'downPower' && timberTurn(age)) s.live = false
  if (land) {
    s.pose = 'low'
    s.live = age < 4
    s.part = s.live ? 2 : 3
  }
  if (poseOnly) return true
  const strokes = [],
    parts = []
  const line = (part, x, h, u, v, r) => {
    parts.push(part)
    strokes.push([dx + x, dy - h, dx + u, dy - v, r])
  }
  const joints = (x, y, hx, hy, bx, by, front = 25, back = -24, foot = air ? 18 : 4, heel = air ? 9 : 4) => {
    s.joints = [x, y, hx, hy, bx, by, front, foot, back, heel].map(Math.round)
  }
  const trail = (x, h, angle, r, sweep) => {
    if (s.live) s.arc = [dx + x, dy - h, angle, r, sweep]
  }
  const blade = (x, h, angle, length, sweep, low = false) => {
    const c = Math.cos(angle),
      v = Math.sin(angle)
    const edge = length * (1 - 0.34 * recovery)
    line('haft', x - c * 12, h - v * 12, x + c * 18, h + v * 18, 6)
    line('leaf', x + c * 13, h + v * 13, x + c * edge, h + v * edge, 15)
    trail(x, h, angle, edge + 11, sweep)
    joints(x * 0.36, low ? -16 : -7 + 4 * v, x, h, -17 - 13 * c, 46 - 12 * v, 24 + 12 * lift, -22 - 12 * lift)
  }
  // The spearhead has its own contact segment. The shaft always deals a
  // light spacing hit, including when another target touches the point.
  const spear = (x, h, angle, length, sweep = 0) => {
    const c = Math.cos(angle),
      v = Math.sin(angle)
    const shaft = length - 47
    line('haft', x - c * 54, h - v * 54, x + c * shaft, h + v * shaft, 8)
    line('point', x + c * shaft, h + v * shaft, x + c * length, h + v * length, 16)
    trail(x, h, angle, length, sweep)
    joints(
      12 * c,
      -9 + 6 * v,
      x,
      h,
      x - 34 * c,
      h - 34 * v,
      22 + 15 * lift,
      -24 - 14 * lift,
      air ? 30 - 15 * t : 4,
      air ? 8 + 15 * t : 4,
    )
  }
  const axe = (x, h, angle, length, sweep) => {
    const c = Math.cos(angle),
      v = Math.sin(angle)
    const u = x + c * length,
      w = h + v * length
    line('haft', x - c * 24, h - v * 24, u, w, 10)
    line('axe', u + v * 31, w - c * 31, u - v * 31, w + c * 31, 23)
    trail(x, h, angle, length + 24, sweep)
    joints(
      c * 16,
      air ? -5 : -14 + 12 * bound(v),
      x + 12 * c,
      h + 12 * v,
      x - 12 * c,
      h - 12 * v,
      30 + 7 * lift,
      -28 - 9 * lift,
      air ? 15 + 10 * lift : 4,
      air ? 28 - 16 * lift : 4,
    )
  }
  // Each joint follows a curved vine. Empty space on the inside of a bend
  // stays safe. The last segment is a bronze, leaf-shaped clasp.
  const vine = (x, h, u, v, bend, width = 10) => {
    const len = Math.hypot(u - x, v - h) || 1
    const steps = Math.min(10, Math.max(3, Math.ceil(len / 33)))
    let px = x,
      ph = h
    for (let i = 1; i <= steps; i++) {
      const q = i / steps
      const curve = (4 * q * (1 - q) * bend) / len
      const xx = mix(x, u, q) - (v - h) * curve
      const hh = mix(h, v, q) + (u - x) * curve
      line(i === steps ? 'clasp' : 'vine', px, ph, xx, hh, i === steps ? width + 5 : width)
      px = xx
      ph = hh
    }
  }
  switch (m) {
    case 'jab1':
      blade(22 + 13 * lift, 53, wind ? 1.7 - 0.55 * prep : 0.7 - 1.09 * t, 68, -0.42)
      break
    case 'jab2':
      joints(-9, -4, 12, 66, -31, 51, 48 + 22 * lift, -16, 33 + 18 * t, 4)
      line('boot', 9, 30, 65 + 31 * lift, 32 + 23 * t, 14)
      break
    case 'jab3':
      blade(21 + 24 * lift, 42 + 12 * t, wind ? -0.4 : -0.27 + 1.08 * t, 95, 0.67)
      break
    case 'tilt':
      blade(24 + 13 * lift, 55, wind ? 1.27 - 0.25 * prep : 0.83 - 1.11 * t, 114 + 12 * lift, -0.64)
      break
    case 'upTilt':
      blade(
        22 * Math.cos(t * pi),
        55 + 9 * lift,
        wind ? 0.75 - 0.81 * prep : -0.07 + 3.07 * t,
        114 + 6 * lift,
        0.83,
      )
      break
    case 'dashAttack':
      blade(12 + 16 * t, 29 + 30 * t, wind ? 1.97 + 0.64 * prep : -0.14 + 1.22 * t, 117 - 17 * t, 0.7, true)
      break
    case 'sweep': {
      const length = wind ? 32 + 74 * prep : mix(144 + 63 * lift, 41, recovery)
      const reach = wind ? prep : 1 + 0.33 * lift - 0.76 * t
      const hand = 11 + 22 * reach,
        height = 48 - 25 * reach
      joints(
        12 * reach,
        -22 * reach,
        hand,
        height,
        -24 - 8 * reach,
        45 + 4 * reach,
        24 + 8 * reach,
        -24 - 8 * reach,
      )
      vine(hand, height, length, 15 + 26 * t * t, wind ? 17 : -11 + 13 * t, 11)
      break
    }
    case 'aerial': {
      s.beat = land ? 3 : t < 0.32 ? 1 : t < 0.76 ? 2 : 3
      const spin = land ? 0 : wind ? 1.64 * prep : 1.64 + pi * 3.55 * t
      const x = land ? 9 : 6 * Math.cos(spin),
        h = land ? 19 : 53 + 4 * lift
      const u = Math.cos(spin),
        v = Math.sin(spin)
      const len = land ? 108 : wind ? 57 + 34 * prep : 99 - 27 * recovery
      for (const dir of [-1, 1]) {
        const ex = x + dir * len * u - 23 * v,
          ey = h + dir * len * v + 23 * u
        line('bow', x, h, ex, ey, 12)
      }
      line(
        'string',
        x - len * u - 23 * v,
        h - len * v + 23 * u,
        x + len * u - 23 * v,
        h + len * v + 23 * u,
        4,
      )
      trail(x, h, spin, len, 0.98)
      joints(
        6 * u,
        land ? -20 : -5,
        x + 13 * u,
        h + 13 * v,
        x - 13 * u,
        h - 13 * v,
        land ? 36 : 18 + 14 * u,
        -20 - 13 * v,
        land ? 4 : 19 + 12 * v,
        land ? 4 : 18 - 12 * v,
      )
      break
    }
    case 'forwardAir':
      spear(
        wind ? -8 + 15 * prep : 31 + 13 * lift,
        58 - 9 * t,
        wind ? 0.9 - 0.71 * prep : 0.11 - 0.27 * t,
        wind ? 149 : mix(173 + 31 * lift, 117, recovery),
      )
      break
    case 'backAir':
      spear(
        wind ? -14 : -29 - 15 * lift,
        56 + 4 * t,
        wind ? 2.02 + 0.78 * prep : pi - 0.17 + 0.24 * t,
        wind ? 143 : mix(188 + 38 * lift, 114, recovery),
      )
      break
    case 'power': {
      const slope = -angle * 0.29
      const reach = wind ? 135 + 32 * charge : mix(215 + 41 * lift + 26 * charge, 118, recovery)
      spear(
        wind ? -6 : 35 + 12 * lift,
        51 + 4 * lift,
        wind ? 0.64 - 0.42 * prep + slope : slope + 0.04 - 0.07 * t,
        reach,
      )
      break
    }
    case 'side': {
      const sweep = angle === 1 ? 0.33 - 1.52 * t : angle === -1 ? 0.74 + 1.09 * t : 1.8 * t ** 1.5
      spear(
        wind ? 5 + 14 * prep : 27 + 11 * lift,
        wind ? 58 - 14 * prep : 42 + 21 * t,
        wind ? 1.32 * (1 - prep) - 0.23 - angle * 0.28 : -0.22 + sweep,
        wind ? 142 + 43 * prep : mix(224 + 17 * lift, 98, recovery),
        (angle === 1 ? -1 : 1) * (0.18 + 0.76 * t),
      )
      break
    }
    case 'upPower':
    case 'upAir': {
      const smash = m === 'upPower'
      const phase = t < 0.31 ? 1 : t < 0.69 ? 2 : 3
      s.beat = phase
      const reach = wind ? 54 + 55 * prep : mix((smash ? 194 + 31 * charge : 174) + 49 * lift, 55, recovery)
      const arc = 2.35 * pi * t
      const u = (smash ? 107 : 86) * Math.cos(arc) * (1 - 0.76 * t)
      const v = reach - (smash ? 134 : 73) * Math.max(0, 1 - 4.2 * t)
      const hand = wind ? 45 : 65 + 12 * lift
      joints(
        11 * Math.cos(arc),
        smash ? -9 + 6 * lift : -4,
        15,
        hand,
        -17,
        hand - 14,
        26,
        -21,
        air ? 8 + 19 * t : 4,
        air ? 23 - 11 * t : 4,
      )
      vine(14, hand, u, v, (smash ? 64 : 55) * Math.sin(arc) * -1, 13)
      if (!wind) vine(-17, hand - 14, -u * 0.78, v - 18, 48 * Math.sin(arc), 10)
      break
    }
    case 'dive':
      axe(
        14,
        wind ? 72 : 48 - 26 * t,
        wind ? 2.55 - 0.99 * prep : 0.19 - 2.42 * t,
        wind ? 92 : 123 + 35 * lift,
        -0.94,
      )
      break
    case 'downPower': {
      const rear = age >= timberBackStart
      const p = rear ? bound((age - timberBackStart) / 7) : bound((age - 16) / 6)
      const dir = rear ? -1 : 1
      const angle = wind
        ? 1.29 - 0.36 * prep
        : timberTurn(age)
          ? -0.15 + (3.47 * (age - timberFrontEnd)) / (timberBackStart - timberFrontEnd)
          : rear
            ? pi - 0.94 + 1.12 * p
            : 0.91 - 1.06 * p
      axe(13 * dir, 46 - 17 * p, angle, wind ? 94 : 136 + 31 * charge + 19 * p, dir * -0.64)
      break
    }
    case 'low': {
      const p = bound(t * 1.27)
      const angle = wind ? 1.12 + 1.18 * prep : mix(2.31, -0.11, p * p * (3 - 2 * p))
      axe(
        13 + 19 * p,
        wind ? 57 + 18 * prep : 76 - 43 * p,
        angle,
        wind ? 109 + 34 * prep : 151 + 34 * p,
        -1.14 * Math.sin(p * pi),
      )
      break
    }
    case 'rise': {
      const x = 12,
        h = 69
      const maxX = pin ? (pin[0] - Math.round(f.x)) * f.face - dx : 66 + 76 * t
      const maxY = pin ? Math.round(f.y) - pin[1] + dy : 284 - 125 * t
      const reach = catchAt
        ? 1 - bound((age - catchAt) / 6)
        : bound(age / 4) * (1 - bound((t - 0.54) / 0.46) * 0.87)
      const u = mix(x, maxX, reach),
        v = mix(h, maxY, reach)
      joints(-5 + 11 * t, 0, x, h, -3, 51, 19 + 17 * t, -26, 37 - 29 * t, 8 + 24 * t)
      vine(x, h, u, v, 14 * Math.sin(2 * pi * t), 10)
      break
    }
    case 'special': {
      const pull = bound(charge * 1.35)
      const theta = angle * 0.38
      const p = wind ? Math.max(0.52 * prep, pull) : 0.43 * (1 - t)
      const draw = 15 + 34 * p
      s.draw = p
      joints(
        -4 - 8 * p,
        -6,
        4 + 39 * Math.cos(theta),
        55 - 39 * Math.sin(theta),
        4 - draw * Math.cos(theta),
        55 + draw * Math.sin(theta),
        26,
        -29,
      )
      s.drawAngle = theta
      return true
    }
    default:
      return false
  }
  if (s.live) {
    s.strokes = strokes
    s.parts = parts
  }
  s.weaponPose = { strokes, parts, t, arc: s.arc }
  return true
}
