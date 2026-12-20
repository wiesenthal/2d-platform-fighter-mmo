import { roster } from './world.js'
import { smashes } from './commands.js'
import { strikingPose, traceStrike } from './strikes.js'

// Animation tracks are sampled at the simulation's 60 Hz. They produce both
// the body pose and the live attack strokes in world units, relative to feet.
// Each row is anticipation, contact, follow-through, recovery.
const tracks = {
  jab1: ['guard', 'strike', 'kick', 'guard'],
  jab2: ['wind', 'kick', 'strike', 'run'],
  jab3: ['low', 'strike', 'upper', 'wind'],
  tilt: ['run', 'kick', 'strike', 'wind'],
  upTilt: ['low', 'upper', 'kick', 'guard'],
  sweep: ['guard', 'low', 'run', 'wind'],
  dashAttack: ['run', 'strike', 'low', 'guard'],
  power: ['wind', 'strike', 'low', 'run'],
  upPower: ['low', 'upper', 'air', 'wind'],
  downPower: ['wind', 'low', 'reverse', 'guard'],
  aerial: ['air', 'kick', 'reverse', 'air'],
  forwardAir: ['air', 'strike', 'plunge', 'kick'],
  backAir: ['kick', 'reverse', 'air', 'guard'],
  upAir: ['guard', 'upper', 'air', 'kick'],
  dive: ['air', 'plunge', 'low', 'wind'],
  special: ['wind', 'strike', 'guard', 'wind'],
  side: ['low', 'run', 'strike', 'wind'],
  low: ['upper', 'low', 'guard', 'run'],
  rise: ['wind', 'upper', 'air', 'guard'],
}
const poseScale = {
  idle: 1,
  run: 0.88,
  step: 0.94,
  air: 1.01,
  ready: 0.8,
  hurt: 0.92,
  strike: 0.84,
  wind: 0.86,
  upper: 1.18,
  low: 0.65,
  plunge: 1.04,
  kick: 0.85,
  guard: 0.84,
  reel: 0.93,
  reverse: 0.89,
}
export const artIndex = (f) => (f.skin >= 10 ? f.skin : f.skin >= 0 ? f.skin + 4 : f.kind)
export const stature = (f) =>
  f.skin >= 10
    ? [65, 93, 125, 161, 193, 210][f.skin - 10]
    : f.skin >= 0
      ? [92, 97, 108, 112, 129, 148][f.skin]
      : roster[f.kind].height || [111, 126, 104, 108][f.kind]
const clamp = (n) => Math.max(0, Math.min(1, n))
const mix = (a, b, t) => a + (b - a) * t
export function attackName(move, combo) {
  return move === 'attack' ? 'jab' + (combo || 1) : move
}

export function poseInfo(f, pose, dx = 0, dy = 0) {
  const h = stature(f) * (poseScale[pose] || 1)
  return { pose, h, dx, dy, strokes: [], live: false, t: 0 }
}

// All angles, reach and contact widths are sampled here for both simulation
// and drawing. A stroke is a round-ended segment (ax,ay,bx,by,radius).
export function actionFrame(f, a = f.attack) {
  if (!a) return null
  const move = attackName(a.move, a.combo ?? f.combo)
  const keys = tracks[move]
  if (!keys) return null
  const age = Math.round(a.age * 60),
    first = Math.ceil(a.delay * 60 - 1e-6)
  const last = Math.floor((a.delay + a.duration) * 60 + 1e-6)
  const charge = Math.round(100 * (a.charge || 0)) / 100
  const t = clamp((age - Math.max(first, 1)) / Math.max(1, last - Math.max(first, 1)))
  const live = !a.charging && age >= first && age <= last
  const wind = a.charging || age < first
  const recoil = clamp((age - last) / 5)
  const part = wind ? 0 : age > last ? 3 : t < (move === 'downPower' ? 0.5 : 0.72) ? 1 : 2
  const h = stature(f)
  const spec = roster[f.kind]
  const art = spec.kit?.[move]
  const style = art?.pattern
  const strong = smashes.has(move)
  const direction = move === 'backAir' ? -1 : 1
  const lunge =
    {
      jab1: 9,
      jab2: 13,
      jab3: 19,
      tilt: 22,
      sweep: 16,
      dashAttack: 21,
      power: 29 + charge * 11,
      forwardAir: 18,
      backAir: 19,
      side: 17,
      special: 13,
    }[move] || 0
  const dx = direction * lunge * (wind ? -0.38 : Math.sin((0.17 + t * 0.77) * Math.PI) * (1 - recoil))
  const dy = live && (move === 'upAir' || move === 'aerial') ? -8 * Math.sin(Math.PI * t) : 0
  let pose = keys[part]
  if (['special', 'side', 'low'].includes(move) && part === 1) {
    if (['pulse', 'well', 'storm', 'orbit', 'rain', 'spout'].includes(style)) pose = 'upper'
    if (['quake', 'wave', 'trap'].includes(style)) pose = 'low'
    if (style === 'rush') pose = art.hop ? 'kick' : art.armor ? 'guard' : 'run'
    if (style === 'blink') pose = 'reverse'
    if (style === 'hook') pose = 'strike'
    if (style === 'return') pose = 'kick'
    if (move === 'special' && f.kind === 1) pose = 'run'
  }
  if (move === 'rise' && live) {
    const early = age < spec.style.turn
    switch (spec.style.path) {
      case 'glide':
        pose = early ? 'kick' : 'run'
        break
      case 'float':
        pose = early ? 'upper' : 'air'
        break
      case 'fold':
        pose = early ? 'strike' : 'upper'
        break
      case 'spring':
        pose = early ? 'kick' : 'upper'
        break
      case 'piston':
        pose = early ? 'guard' : 'upper'
        break
      case 'vault':
        pose = early ? 'upper' : 'kick'
        break
      case 'mirror':
        pose = early ? 'wind' : 'strike'
        break
      case 'swing':
        pose = early ? 'strike' : 'reverse'
        break
      case 'spiral':
        pose = ['kick', 'upper', 'reverse', 'air'][Math.floor(4 * t) % 4]
        break
      case 'zigzag':
        pose = Math.floor(age / spec.style.turn) % 2 ? 'reverse' : 'kick'
        break
      case 'uppercut':
        pose = early ? 'upper' : 'guard'
        break
    }
  }
  if (move === 'aerial' && part === 1 && spec.kit?.aerial === 'spike') pose = 'plunge'
  if (move === 'dashAttack' && part === 1 && spec.mass > 1.1) pose = 'guard'
  pose = strikingPose(spec.style.form, move, part, pose)
  const sample = poseInfo(f, pose, dx, dy)
  Object.assign(sample, { live, t, move, part })
  if (!live) return sample
  const size = f.boss ? 1.43 : 1
  const reach = spec.reach * size,
    scale = Math.min(1.25, h / 108)
  const output = sample.strokes
  const swing = Math.sin(Math.PI * t),
    push = 0.74 + 0.26 * swing
  const stroke = (ax, ay, bx, by, width) => output.push([ax, ay, bx, by, width * size])
  function arc(x, y, length, from, to, width, spread) {
    const angle = mix(from, to, t)
    for (let j = 0; j < 3; j++) {
      const a = angle - (Math.sign(to - from) * j * spread) / 2
      const len = length * (1 - j * 0.055)
      stroke(
        x + Math.cos(a) * length * 0.14,
        y + Math.sin(a) * length * 0.14,
        x + Math.cos(a) * len,
        y + Math.sin(a) * len,
        width * (1 - j * 0.14),
      )
    }
  }
  const y = -h * 0.48
  const { form } = spec.style
  if (traceStrike(sample, form, y, reach, charge, stroke, arc)) {
    if (form !== 'blade') sample.shape = form
    if (move === 'tilt' && (form === 'fist' || form === 'orbit')) {
      sample.beat = t < 0.5 ? 1 : 2
      if (!output.length) sample.live = false
    }
    return sample
  }
  switch (move) {
    case 'jab1':
      stroke(14, y, reach * push * 0.86, y - 3 + 6 * t, 13)
      break
    case 'jab2':
      arc(13, y + 7, reach * 0.87, 0.36, -0.36, 14, 0.23)
      break
    case 'jab3':
      arc(8, y + 11, reach * 1.05, 0.57, -0.85, 20, 0.37)
      break
    case 'tilt':
      stroke(22, y + 11, reach * (0.82 + 0.3 * swing), y - 7 - 18 * t, 19)
      break
    case 'upTilt':
      arc(5, y, reach * 0.93, 0.12, -2.36, 18, 0.39)
      break
    case 'sweep':
      stroke(10, -15, reach * (0.86 + 0.28 * swing), -16 - 13 * swing, 16)
      break
    case 'dashAttack':
      arc(14, y + 10, reach * 0.98, -0.75, 0.42, 24, 0.31)
      break
    case 'power':
      arc(10, y, reach * (1.04 + 0.36 * charge), -0.99, 0.55, 21 + charge * 7, 0.44)
      break
    case 'upPower':
      arc(0, y, reach * (1.12 + 0.4 * charge), -0.17, -Math.PI + 0.17, 22 + charge * 9, 0.48)
      break
    case 'downPower': {
      const side = t < 0.5 ? 1 : -1,
        u = (t * 2) % 1
      stroke(
        side * 9,
        -25,
        side * (0.9 + 0.27 * Math.sin(Math.PI * u) + charge * 0.32) * reach,
        -24 - 14 * Math.sin(u * Math.PI),
        22 + charge * 6,
      )
      break
    }
    case 'aerial': {
      const r = reach * 0.91
      arc(0, y, r, -0.18, Math.PI * 2 - 0.18, 17, 0.64)
      if (f.kind === 0 || spec.kit?.aerial === 'spin')
        arc(0, y, r, Math.PI - 0.18, 3 * Math.PI - 0.18, 16, 0.64)
      break
    }
    case 'forwardAir':
      arc(12, y - 8, reach * 1.09, -1.13, 0.97, 19, 0.47)
      break
    case 'backAir':
      stroke(-10, y, -reach * (0.84 + 0.37 * swing), y - 9 + 29 * t, 22)
      break
    case 'upAir':
      arc(0, y, reach * 1.12, -2.91, -0.21, 20, 0.5)
      break
    case 'dive':
      stroke(3, y, 12 + 13 * t, -4 + reach * 0.56 * push, 25)
      break
    case 'rise': {
      const { path, turn } = spec.style
      if (!['spiral', 'swing'].includes(path)) sample.shape = form
      const early = age < turn
      const w = 22 * scale
      const span = reach * (0.58 + 0.32 * swing)
      switch (path) {
        case 'spiral':
          arc(1, y, span, 0.14, -Math.PI * 2, w, 0.68)
          arc(1, y, span, Math.PI + 0.14, -Math.PI, w, 0.68)
          break
        case 'uppercut':
          stroke(14, y + 16, 28, y - span, w * 1.4)
          stroke(-span * 0.5, y - span, span * 0.7, y - span, w)
          break
        case 'float':
          stroke(-span, y - 9, span, y - 9, w)
          stroke(0, y - 26, 0, 32 + swing * 35, w * 1.45)
          break
        case 'glide':
          stroke(4, y + 10, span * 1.37, y - (early ? 55 : 3), w)
          stroke(-28, y, -span, y + 50 * (1 - t), w * 0.63)
          break
        case 'spring':
          stroke(-span * 0.7, -12, span * 0.7, -12, w * (early ? 0.83 : 1.24))
          if (!early) stroke(0, -10, 0, y - span, w * 0.82)
          break
        case 'swing':
          arc(4, y + 9, reach * 1.17, 0.28, -3.24, w, 0.45)
          break
        case 'piston':
          if (early) stroke(8, y, span, y - 13, w)
          else stroke(15, y, 19, y - 1.49 * span, w * 1.39)
          break
        case 'fold':
          stroke(0, y, early ? span * 1.42 : 8, early ? y : y - span * 1.26, w)
          break
        case 'vault':
          stroke(18, -9, early ? 29 : span * 1.26, y - (early ? span * 1.4 : 17), w * 0.93)
          break
        case 'mirror':
          stroke(-span, y + 17, span, y - 17, w)
          if (!early) stroke(0, y, span * 0.9, y + 40, w * 0.88)
          break
        case 'zigzag': {
          const sign = Math.floor(age / turn) % 2 ? -1 : 1
          stroke(0, y + 17, sign * span * 1.2, y - 31, w)
          stroke(-15 * sign, y, -sign * span * 0.65, y + 16, w * 0.6)
          break
        }
      }
      break
    }
    case 'special':
      if (f.kind === 1) stroke(0, y + 8, reach * 0.65, y - 11, 33)
      break
    case 'side':
      if (f.kind === 1)
        stroke(20, y, reach * (1 + 1.74 * Math.sin(Math.PI * Math.min(1, t * 1.6))), y - 6, 19)
      if (f.kind === 0) stroke(-57, y + 6, 105, y - 11, 26)
      break
  }
  return sample
}
export function neutralPose(f) {
  if (f.stun || f.state === 'hurt') return 'reel'
  if (f.parry || f.state === 'parry') return 'guard'
  if (f.state === 'ready' || (f.ground >= 0 && f.mask & 4)) return 'wind'
  if (f.dash || f.state === 'dash') return 'run'
  if (f.ground < 0 || f.state === 'air') return 'air'
  return Math.abs(f.vx) > 68 ? 'run' : 'idle'
}
export function body(f, sample = actionFrame(f)) {
  const { h, dx, dy, pose } = sample || poseInfo(f, neutralPose(f))
  const k = artIndex(f)
  const x = dx + (pose === 'reel' ? -h * 0.09 : pose === 'run' ? h * 0.08 : 0)
  if (k === 10 || k === 11 || k === 12 || k === 15)
    return [x - h * 0.31, dy - h * 0.43, x + h * 0.27, dy - h * 0.54, h * 0.24]
  if (k === 32) return [x, dy - h * 0.38, x, dy - h * 0.51, h * 0.35]
  const radius = Math.min(h * 0.3, stature(f) * 0.227)
  return [x, dy - radius - 4, x, dy - h * (pose === 'upper' ? 0.66 : 0.77), radius]
}
function segmentDistance2(px, py, ax, ay, bx, by) {
  const x = bx - ax,
    y = by - ay
  const u = clamp(((px - ax) * x + (py - ay) * y) / (x * x + y * y || 1))
  return (px - ax - x * u) ** 2 + (py - ay - y * u) ** 2
}
export function intersects([ax, ay, bx, by, r], [cx, cy, dx, dy, s]) {
  const det = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx)
  if (det) {
    const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / det
    const v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / det
    if (u >= 0 && u <= 1 && v >= 0 && v <= 1) return true
  }
  return (
    Math.min(
      segmentDistance2(ax, ay, cx, cy, dx, dy),
      segmentDistance2(bx, by, cx, cy, dx, dy),
      segmentDistance2(cx, cy, ax, ay, bx, by),
      segmentDistance2(dx, dy, ax, ay, bx, by),
    ) <=
    (r + s) ** 2
  )
}
export function contact(strokes, x, y, face, b) {
  const [x1, y1, x2, y2, r] = body(b)
  const target = [
    (b.x - x + x1 * b.face) * face,
    b.y - y + y1,
    (b.x - x + x2 * b.face) * face,
    b.y - y + y2,
    r,
  ]
  return strokes.some((shape) => intersects(shape, target))
}

// Shots use the same local-coordinate strokes as limbs and weapons. Telegraphs
// and delayed impacts do not have damaging geometry.
export function shotTrace(type, radius, life, delay, kind, vx = 0, vy = 0) {
  if (delay > 0) return []
  const disk = (r) => [[0, 0, 0, 0, r]]
  switch (type) {
    case 'storm':
      return [[0, -360, 0, 27, 25]]
    case 'blink':
      return [[-radius, 0, radius, 0, 26]]
    case 'trap':
      return disk(67)
    case 'mine':
      return disk(82)
    case 'well':
      return life > 110 ? [] : disk(158)
    case 'vortex':
      return life > 100 ? [] : disk(157)
    case 'pulse':
      return disk(radius)
    case 'hook':
      return [[-11, 0, 18, 0, 17]]
    case 'wave':
    case 'quake':
      return [[-18, -49, 5, 6, 28]]
    case 'rush':
      return [[-32, -12, 17, 0, 35]]
    case 'mist':
      return disk(44)
    case 'spout':
      return [[0, -25, 0, Math.max(26, Math.min(230, 388 - life)), 19]]
    case 'rain':
      return [[0, -43, 0, 38, 10]]
    case 'return':
      return disk(34)
    case 'fan':
    case 'snake':
    case 'lance': {
      const angle = Math.atan2(vy, Math.abs(vx)),
        x = Math.cos(angle),
        y = Math.sin(angle)
      return type === 'lance' && kind === 16
        ? [[0, -42, 0, 42, 20]]
        : [[-30 * x, -30 * y, 22 * x, 22 * y, type === 'lance' ? 14 : 11]]
    }
    case 'special':
      return kind === 3 ? [[-22, 0, 21, 0, 8]] : disk(kind === 2 ? 27 : 20)
    default:
      return disk(radius || 20)
  }
}
export function shotGeometry(s) {
  return shotTrace(
    s.art?.pattern ?? s.type,
    Math.round(s.radius || 0),
    Math.round(s.life * 1000),
    Math.round((s.delay || 0) * 1000),
    s.kind,
    Math.round(s.vx),
    Math.round(s.vy),
  )
}
