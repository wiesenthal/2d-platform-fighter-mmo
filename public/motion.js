import { redwoodPose } from './redwood.js'
import { greatbladePose } from './greatblade.js'
import { strike, shellRoll } from './attacks.js'
import { gripPose } from './grips.js'
import { lizardPose } from './lizard.js'
import { roster } from './world.js'
import { smashes } from './commands.js'
import { traceWeapon } from './weapons.js'
import { strikingPose } from './strikes.js'

// Animation tracks are sampled at the simulation's 60 Hz. They produce both
// the body pose and the live attack strokes in world units, relative to feet.
// Each row is anticipation, contact, follow-through, recovery.
const tracks = {
  grab: ['guard', 'strike', 'upper', 'guard'],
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
  follow: ['wind', 'upper', 'strike', 'guard'],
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
  evade: 0.86,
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
// World residents and selectable fighters have independent artwork.
export const heroArt = 36
export const artIndex = (f) =>
  f.skin >= 10 ? f.skin : f.skin >= 0 ? f.skin + 4 : (f.key ?? f.id) < 0 ? f.kind : heroArt + f.kind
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
export function actionFrame(f, a = f.attack, poseOnly = false) {
  if (!a) return null
  const move = attackName(a.move, a.combo ?? f.combo)
  const d = roster[f.kind].discipline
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
    if (['forge', 'quake', 'wave', 'trap'].includes(style)) pose = 'low'
    if (style === 'rush') pose = art.hop ? 'kick' : art.armor ? 'guard' : 'run'
    if (style === 'hook') pose = 'strike'
    if (style === 'return') pose = 'kick'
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
      case 'spring':
        pose = early ? 'kick' : 'upper'
        break
      case 'piston':
        pose = early ? 'guard' : 'upper'
        break
      case 'vault':
        pose = early ? 'upper' : 'kick'
        break
      case 'swing':
        pose = early ? 'strike' : 'reverse'
        break
      case 'zigzag':
        pose = Math.floor(age / spec.style.turn) % 2 ? 'reverse' : 'kick'
        break
      case 'uppercut':
        pose = early ? 'upper' : 'guard'
        break
    }
  }
  if (move === 'dashAttack' && part === 1 && spec.mass > 1.1) pose = 'guard'
  pose = strikingPose(spec.style.form, move, part, pose)
  if (move.startsWith('jab')) {
    const beat = Number(move[3]) - 1
    const poseIndex = part === 0 ? beat : part === 3 ? 0 : Math.min(3, beat + part)
    pose = d.poses[poseIndex]
  }
  if (move === 'dashAttack' && live) {
    const dash = d.dash
    pose =
      age < dash.turn
        ? dash.vy
          ? 'kick'
          : d.poses[1]
        : dash.exitX < 0
          ? 'reverse'
          : dash.exitY < 0
            ? 'upper'
            : dash.exitY > 0
              ? 'plunge'
              : d.poses[3]
  }
  if (move === 'follow') pose = d.poses[part === 1 ? 3 : part === 2 ? 2 : 0]
  if (move === 'aerial' && live) {
    const firstPose = {
      drop: 'upper',
      float: 'air',
      wheel: 'kick',
      bound: 'low',
      pendulum: 'upper',
      swoop: 'kick',
      reverse: 'strike',
      rocket: 'strike',
      pierce: 'kick',
      orbit: 'wind',
      brake: 'guard',
    }
    const lastPose = {
      drop: 'plunge',
      float: 'upper',
      wheel: 'reverse',
      bound: 'kick',
      pendulum: 'reverse',
      swoop: 'plunge',
      reverse: 'reverse',
      rocket: 'run',
      pierce: 'strike',
      orbit: 'reverse',
      brake: 'reel',
    }
    pose = t < 0.45 ? firstPose[d.flight] : lastPose[d.flight]
  }
  if (move === 'downPower' && live) {
    const rear = d.ground === 'reverse' ? t < 0.5 : d.ground === 'cross' && t >= 0.5
    pose = rear ? 'reverse' : d.ground === 'garden' && t > 0.35 ? 'upper' : t < 0.54 ? 'low' : d.poses[3]
  }
  if (move === 'side') {
    const cues = {
      return: ['wind', 'strike', 'kick', 'guard'],
      cleave: ['wind', 'strike', 'upper', 'low'],
      throw: ['guard', 'strike', 'reverse', 'wind'],
      vaultKick: ['low', 'kick', 'air', 'guard'],
      crush: ['upper', 'strike', 'low', 'reel'],
      reap: ['low', 'strike', 'upper', 'wind'],
      well: ['wind', 'upper', 'guard', 'air'],
      rotor: ['guard', 'upper', 'strike', 'air'],
      pursuit: ['run', 'strike', 'upper', 'guard'],
    }[style]
    if (cues) pose = cues[part]
    if (style === 'throw' && live) pose = t < 0.23 ? 'strike' : t < 0.6 ? 'upper' : 'reverse'
    if (style === 'crush' && live) pose = t < 0.21 ? 'upper' : t < 0.5 ? 'strike' : 'low'
    if (style === 'cleave' && live) pose = t < 0.25 ? 'low' : t < 0.72 ? 'strike' : 'upper'
  }
  const sample = poseInfo(f, pose, dx, dy)
  Object.assign(sample, { live, t, move, part })
  if (a.detail?.angle) sample.angle = a.detail.angle
  if (a.detail?.encore) sample.encore = true
  sample.step = wind
    ? a.charging
      ? 3
      : Math.round((3 * age) / Math.max(first, 1))
    : part === 3
      ? Math.round(12 + recoil * 4)
      : Math.round(4 + 8 * t)
  if (strong && wind && charge > 0) sample.step = 3
  if (artIndex(f) >= heroArt) {
    sample.h = h * (move === 'sweep' ? 0.86 : move === 'low' && style === 'skid' ? 0.78 : 1)
  }
  if (artIndex(f) === heroArt + 2 && live) {
    sample.power = charge
    sample.tick = age
    if (move === 'low') sample.beat = charge && age <= 12 ? 1 : 2
    sample.roll = shellRoll(sample)
  }
  if (move === 'side') {
    sample.sideStep = wind
      ? a.charging
        ? 3
        : Math.min(3, Math.round((3 * age) / first))
      : part === 3
        ? Math.round(12 + recoil * 4)
        : Math.round(4 + 8 * t)
    if (art.hold && charge > 0 && wind) sample.sideStep = 3
    if (style === 'crush' && a.grip === 'pin') {
      const p = clamp(a.gripFrame / 13),
        height = Math.sin(Math.PI * p)
      sample.live = false
      sample.joints = [7, -12 + 14 * height, 52, 34 + 51 * height, 36, 22 + 51 * height, 28, 4, -26, 4].map(
        Math.round,
      )
      return sample
    }
    if (a.detail?.snare) {
      sample.snare = true
      if (wind) sample.joints = [11, -11, 28 + Math.round((19 * age) / first), 37, 12, 48, 26, 4, -28, 5]
    }
    if (style === 'pursuit') {
      sample.airRun = a.detail?.airRun || false
      if (a.detail?.stopped && age > a.detail.stopped) {
        sample.live = false
        sample.sideStep = 12 + Math.min(4, age - a.detail.stopped)
        return sample
      }
    }
    if (style === 'throw' && a.grip === 'vault') {
      const n = a.gripFrame
      sample.live = false
      sample.sideStep = Math.round(4 + 4 * clamp(n / 6) + 4 * clamp((n - 15) / 10))
      if (n > 15 && f.vx * f.face > 0) sample.sideStep = 16 - sample.sideStep
      sample.dx = 0
      return sample
    }
    if (style === 'throw' && live) sample.sideStep = 4 + Math.round(2 * t)
    if (artIndex(f) >= heroArt) sample.h = h
  }
  if (move === 'grab' && a.grip) {
    gripPose(sample, f.kind, a, d.weapon)
    return sample
  }
  if (artIndex(f) === heroArt + 4 && redwoodPose(sample, f, a, age, charge, poseOnly)) return sample
  if (artIndex(f) === heroArt + 1 && greatbladePose(sample, f, age, charge, poseOnly)) return sample
  if (artIndex(f) === heroArt && lizardPose(sample, a, age, poseOnly, f.ground < 0)) return sample
  if (!live || poseOnly) return sample
  if (move === 'grab') {
    sample.live = t <= 0.24
    if (sample.live)
      sample.strokes.push([
        17,
        -h * 0.49,
        d.weapon === 'arrow' ? 68 : Math.min(116, spec.reach * (d.weapon === 'shell' ? 0.86 : 0.7)),
        -h * 0.43,
        17,
      ])
    return sample
  }
  const size = f.boss ? 1.43 : 1
  const reach = spec.reach * size,
    scale = Math.min(1.25, h / 108)
  const output = sample.strokes
  const swing = Math.sin(Math.PI * t)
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
  if (
    artIndex(f) > heroArt &&
    move !== 'special' &&
    move !== 'follow' &&
    (move !== 'side' || art.melee) &&
    (move !== 'low' || art.melee || art.plunge) &&
    strike(sample, d.weapon, charge)
  )
    return sample
  if (traceWeapon(sample, spec, y, reach, charge, size)) return sample
  switch (move) {
    case 'rise': {
      const { path, turn } = spec.style
      if (path !== 'swing') sample.shape = form
      const early = age < turn
      const w = 22 * scale
      const span = reach * (0.58 + 0.32 * swing)
      switch (path) {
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
          for (const side of [-1, 1]) {
            const phase = 5 * Math.PI * t
            stroke(0, y, side * span * Math.cos(phase), y + side * 47 * Math.sin(phase), w * 1.38)
          }
          stroke(0, y, -2, y - 1.2 * span, w * 0.84)
          break
        case 'vault':
          stroke(18, -9, early ? 29 : span * 1.26, y - (early ? span * 1.4 : 17), w * 0.93)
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
  }
  return sample
}
export function neutralPose(f) {
  if (f.stun || f.state === 'hurt') return 'reel'
  if (f.parry || f.state === 'parry' || f.guardTime || f.state === 'guard') return 'guard'
  if (f.state === 'ready' || (f.ground >= 0 && f.mask & 4)) return 'wind'
  if (f.dash || f.state === 'dash') return f.ground < 0 && artIndex(f) >= heroArt ? 'evade' : 'run'
  if (f.ground < 0 || f.state === 'air') return 'air'
  return Math.abs(f.vx) > 68 ? 'run' : 'idle'
}
export function body(f, sample = actionFrame(f, f.attack, true)) {
  const { h, dx, dy, pose } = sample || poseInfo(f, neutralPose(f))
  if (sample?.roll) {
    const [x, y, , , r] = sample.roll
    return [x, y, x, y, r * 0.86]
  }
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
  return contactIndex(strokes, x, y, face, b) >= 0
}

// Sample each opponent once. Archera draws her weapon edge last so it
// can take priority over the haft. Robutt's jet has its core first.
export function contactIndex(strokes, x, y, face, b, edgeFirst = false) {
  const [x1, y1, x2, y2, r] = body(b)
  const target = [
    (b.x - x + x1 * b.face) * face,
    b.y - y + y1,
    (b.x - x + x2 * b.face) * face,
    b.y - y + y2,
    r,
  ]
  for (let n = 0; n < strokes.length; n++) {
    const i = edgeFirst ? strokes.length - 1 - n : n
    if (intersects(strokes[i], target)) return i
  }
  return -1
}

// Shots use the same local-coordinate strokes as limbs and weapons. Telegraphs
// and delayed impacts do not have damaging geometry.
export function shotTrace(type, radius, life, delay, kind, vx = 0, vy = 0) {
  if (delay > 0) return []
  const disk = (r) => [[0, 0, 0, 0, r]]
  switch (type) {
    case 'forge':
      return [[0, 0, 0, -28 - 105 * Math.sin(Math.PI * clamp(life / 390)), 41]]
    case 'kiln':
      return [[0, 0, 0, -34 - 145 * Math.sin(Math.PI * clamp(life / 245)), 43]]
    case 'needle': {
      const slope = Math.atan2(vy, Math.abs(vx))
      return [[-25 * Math.cos(slope), -25 * Math.sin(slope), 12 * Math.cos(slope), 12 * Math.sin(slope), 9]]
    }
    case 'storm':
      return [[0, -360, 0, 27, 25]]
    case 'beam': {
      const theta = Math.atan2(vy, Math.abs(vx))
      const x = radius * Math.cos(theta),
        y = radius * Math.sin(theta)
      return [[-x, -y, x, y, 17]]
    }
    case 'blink':
      return [[-radius, 0, radius, 0, 26]]
    case 'quarry':
      return [[-58, 0, 44, 0, 43]]
    case 'flarePunch':
      return [[-52, 2, 37, -8, 35]]
    case 'intake':
      return [
        [-28, 0, 111, 0, 47],
        [111, 0, 244, 0, 72],
      ]
    case 'trap':
      return disk(67)
    case 'mine':
      return disk(82)
    case 'well':
      return life > 110 ? [] : disk(radius || 158)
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
      return type === 'lance' && kind === 1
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
