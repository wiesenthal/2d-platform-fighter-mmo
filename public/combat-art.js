// Shared combat art for the road, the move list and frame-by-frame comparison.
// Effects use the strike or confirmed hit as their origin and never change reach.
import { poly, disk, spark } from './pixel.js'
import { actionFrame } from './motion.js'
const tau = 2 * Math.PI
const ivory = '#fff9d5'
const accents = [
  ['#ff6c2c', '#ffdb51'],
  ['#de3a24', '#ffb63f'],
  ['#008592', '#9fffd1'],
  ['#cc26ae', '#ff96e0'],
  ['#1ca14e', '#e0ff71'],
  ['#7538bd', '#dac0ff'],
  ['#2263eb', '#70fbff'],
  ['#ed2630', '#ffb056'],
]
// Stack labels above overlapping actors. Each pass strictly decreases y,
// including when both fighters and labels occupy the same column.
export function clearLabelY(x, y, width, vertical, occupied) {
  for (let pass = 0; pass < occupied.length; pass++) {
    let next = y
    for (const region of occupied) {
      if (Math.abs(region.x - x) >= (region.w + width) * 0.5 + 4) continue
      if (region.top >= next + 16 * vertical || region.bottom <= next - 16 * vertical) continue
      next = region.top - 20 * vertical
    }
    if (next === y) return y
    y = next
  }
  return y
}
const shieldImages = new Map()
function arc(c, x, y, r, start, end, color, width) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.arc(x, y, r, start, end)
  c.stroke()
}
export function guardOrb(c, kind, h) {
  let shield = shieldImages.get(kind)
  if (!shield) {
    const [dark, light] = accents[kind]
    shield = document.createElement('canvas')
    shield.width = shield.height = 160
    const ctx = shield.getContext('2d')
    ctx.translate(80, 80)
    const film = ctx.createRadialGradient(-12, -16, 6, 0, 0, 73)
    film.addColorStop(0, '#ffffff0a')
    film.addColorStop(0.69, light + '25')
    film.addColorStop(0.9, dark + '70')
    film.addColorStop(1, light + 'dd')
    disk(ctx, 0, 0, 73, film)
    arc(ctx, 0, 0, 73, 0, tau, '#221437', 5)
    arc(ctx, 0, 0, 72, 0, tau, light, 3)
    arc(ctx, 0, 0, 67, 3.52, 5.37, ivory, 3)
    arc(ctx, 0, 0, 61, 3.93, 4.36, '#fffffff0', 6)
    arc(ctx, 0, 0, 68, 0.21, 1.98, '#ffffffaa', 2)
    spark(ctx, -51, -46, 10, ivory)
    shieldImages.set(kind, shield)
  }
  const w = Math.round(h * 0.69)
  c.drawImage(shield, -w, -w - h * 0.46, w * 2, w * 2)
}
export function hitDirection(vx, vy, facing) {
  return Math.abs(vx) + Math.abs(vy) > 90 ? Math.atan2(vy, vx) : facing < 0 ? -2.94 : -0.2
}
// Three layers of directional rays. A big launch tears a colored seam through
// the ring. A parry closes around the defender instead of pointing at a victim.
export function impact(c, kind, angle, age, damage, big = false, parry = false) {
  if (age < 0 || age >= 1) return
  const [dark, bright] = parry ? ['#176ec8', '#73fff4'] : accents[kind]
  const t = 1 - (1 - age) ** 3
  const scale = parry ? 1.15 : big ? 1.25 : Math.min(1, 0.44 + damage * 0.027)
  c.save()
  c.globalAlpha *= Math.min(1, (1 - age) * 2.4)
  c.rotate(angle)
  c.scale(scale, scale)
  if (parry) {
    arc(c, 0, 0, 23 + 60 * t, 0, tau, bright, 6 * (1 - age))
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI * 0.5)
      const d = 16 + 50 * t
      poly(c, bright, [d, -18, d + 10, 0, d, 18, d + 4, 0])
      spark(c, d + 11, 0, 11 * (1 - age) + 2, ivory)
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 - t * 0.5
      arc(c, 0, 0, 15 + 52 * t, a, a + 1.26 - age, bright, 5 * (1 - age))
    }
    if (big) {
      for (const dir of [-1, 1]) {
        c.save()
        c.scale(dir, dir)
        c.scale(t, 1)
        poly(c, dark, [5, -5, 74, -24, 64, -9, 164, -28, 46, 5, 54, -8, 8, 8], '#381124', 5)
        poly(c, ivory, [17, -2, 64, -17, 56, -5, 133, -21, 53, -1, 59, -12])
        c.restore()
      }
    }
  }
  const n = parry ? 4 : 7
  c.rotate(parry ? Math.PI / 4 : -0.08)
  for (let i = 0; i < n; i++) {
    const len = parry ? 90 : i === 0 ? 121 : i % 2 ? 76 : 52
    const r = len * (0.53 + 0.47 * t)
    const w = (1 - age) * (i ? 10 : 17)
    const x = Math.min(r - 3, age * age * len)
    poly(c, dark, [x, 0, x + 6, -w, r, -3, x + 10, w])
    poly(c, bright, [x, -4, x + 4, -w * 0.74, r * 0.92, -2, x + 4, w * 0.65])
    poly(c, ivory, [x, 0, x + 2, -w * 0.46, r * 0.77, 0, x + 2, w * 0.46])
    if (!parry && age < 0.8) spark(c, r + 8 * t, -5 - 14 * t, 4 * (1 - age), bright)
    c.rotate(tau / n)
  }
  spark(c, 0, 0, 42 * (1 - age), ivory)
  c.restore()
}

export function unpackAttack(animation, state, charge) {
  if (!animation) return null
  const [move, tick, delay, duration, combo, grip, gripFrame, detail] = animation
  return {
    move,
    age: tick / 60,
    delay: delay / 1000,
    duration: duration / 1000,
    combo,
    grip,
    gripFrame,
    detail,
    charging: state === 'charge',
    charge: charge / 100,
  }
}

// Place the spark on the striking segment nearest the hit, on the attacker's
// side of the target. A projectile or a throw may have no active limb.
export function contactPoint(f, x, y, face) {
  const tx = x - (Math.sign(x - f.x) || face) * 14
  if (!f.attack) return [tx, y]
  const sample = actionFrame(f)
  if (!sample?.live) return [tx, y]
  const px = (tx - f.x) * f.face,
    py = y - f.y
  let best = Infinity,
    hitX = tx,
    hitY = y
  for (const [ax, ay, bx, by, r] of sample.strokes) {
    const dx = bx - ax,
      dy = by - ay
    const p = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
    const u = ax + dx * p,
      v = ay + dy * p
    const distance = Math.hypot(u - px, v - py)
    if (distance < best && distance < r + 43) {
      const w = Math.min(1, (r * 0.7) / (distance || 1))
      hitX = f.x + (u + (px - u) * w) * f.face
      hitY = f.y + v + (py - v) * w
      best = distance
    }
  }
  return [hitX, hitY]
}

// Recover an impact from the same damage transition when stepping a clip
// backwards or jumping to a specific frame. No particles accumulate on pause.
export function previewContact(c, clip, index, kind) {
  for (let i = index; i > Math.max(0, index - 9); i--) {
    const [actor, , victim] = clip[i]
    if (!victim) return
    const delta = victim[7] - clip[i - 1][2][7]
    if (delta <= 0) continue
    const side = Math.sign(victim[3] - actor[3]) || actor[5]
    c.save()
    const source = {
      key: actor[0],
      kind: actor[1],
      x: actor[3],
      y: actor[4],
      face: actor[5],
      skin: actor[16],
      ground: actor[26],
      attack: unpackAttack(actor[25], actor[6], actor[20]),
    }
    const [x, y] = contactPoint(source, victim[3], victim[4] - 52, side)
    c.translate(x, y)
    impact(
      c,
      kind,
      hitDirection(victim[21], victim[22], side),
      (index - i + 1) / 10,
      delta,
      Math.hypot(victim[21], victim[22]) > 1150,
    )
    c.restore()
    break
  }
}

// Distinct falling-off edges leave the active part of a kick or weapon visible.
export function swingTrail(c, s, kind) {
  if (!s.live || !s.parts?.length || s.arc || s.move === 'grab') return
  const spin =
    !!s.roll || (s.move === 'aerial' && (kind === 4 || kind === 6)) || (kind === 6 && s.move === 'side')
  let best = 0,
    tipX = 0,
    tipY = 0,
    thickness = 0
  for (const [ax, ay, u, v, r] of s.strokes) {
    const radius = u * u + (v + 53) * (v + 53)
    if (radius > best) {
      best = radius
      tipX = u
      tipY = v
      thickness = r
    }
  }
  if (best < 2800 || best > 80000) return
  const [dark, bright] = accents[kind]
  const radius = Math.sqrt(best)
  c.save()
  c.translate(0, -53)
  c.rotate(Math.atan2(tipY + 53, tipX))
  const reverse = s.move === 'dive' || s.move === 'sweep' || s.airRun || s.move === 'downPower'
  c.scale(1, reverse ? -1 : 1)
  const sweeping =
    spin ||
    s.move === 'upAir' ||
    s.move === 'upPower' ||
    s.move === 'aerial' ||
    s.move === 'upTilt' ||
    s.encore
  const bands = spin ? 2 : 1
  if (sweeping) {
    const length = (spin ? 1.85 : 0.72) * (0.65 + 0.35 * Math.sin(s.t * Math.PI))
    for (let j = 0; j < bands; j++) {
      const r = radius + Math.min(11, thickness * 0.55)
      c.beginPath()
      c.arc(0, 0, r, 0, length)
      c.arc(0, 0, r - 18, length * 0.1, 0, true)
      c.closePath()
      c.fillStyle = dark + '79'
      c.fill()
      arc(c, 0, 0, r - 2, 0, length * 0.77, bright, 3.5)
      arc(c, 0, 0, r + 4, 0, length * 0.4, ivory, 1.5)
      arc(c, 0, 0, r - 11, 0.08, length * 0.92, bright + 'ab', 2)
      c.rotate(Math.PI)
    }
  } else {
    const r = radius
    const width = Math.min(24, thickness + 3)
    poly(c, dark + '94', [r, -width, r, width, r * 0.22, width * 0.5, r * 0.44, 0, r * 0.13, -width])
    poly(c, bright, [r - 6, -width, r - 12, 1 - width * 0.68, r * 0.23, -width - 1])
    poly(c, ivory, [r - 7, width * 0.73, r - 10, width * 0.59, r * 0.47, width * 0.66])
  }
  c.restore()
}

// The launch trail uses a shared smoke stamp and is spaced by travel distance.
let cloud
export function wakePuff(c, t, dir, large) {
  if (!cloud) {
    cloud = document.createElement('canvas')
    cloud.width = 80
    cloud.height = 62
    const ctx = cloud.getContext('2d')
    for (const [x, y, r] of [
      [15, 37, 12],
      [30, 24, 17],
      [49, 26, 19],
      [62, 34, 14],
      [38, 39, 18],
    ]) {
      disk(ctx, x, y, r, '#c793ad')
      disk(ctx, x, y - 4, r * 0.89, '#ffe3da')
      disk(ctx, x + 3, y - 7, r * 0.68, '#fff8e9')
    }
  }
  c.rotate(dir)
  c.globalAlpha *= (1 - t) * 0.86
  const size = (large ? 52 : 32) * (0.74 + t)
  c.drawImage(cloud, -size * 0.5, -size * 0.38, size, size * 0.77)
}
