import { poly, disk, box, spark } from './pixel.js'
import { actionJoints, sideJoints } from './fighter-art.js'

const ink = '#281634',
  bronze = '#a4472c',
  gold = '#ffc34d',
  pale = '#fff6c2',
  mint = '#63f8e2',
  deep = '#137285'
const tau = Math.PI * 2
export function crown(c, x, y, scale, turn = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.scale(scale, scale)
  poly(c, bronze, [-21, 16, -28, -15, -12, -5, 0, -24, 12, -5, 28, -15, 21, 16, 0, 22], ink, 6)
  poly(c, gold, [-21, 6, -28, -15, -12, -5, 0, -24, 12, -5, 28, -15, 21, 6, 0, 12])
  poly(c, pale, [-20, -6, -28, -15, -12, -5, 0, -24, 0, -16, -11, 1])
  poly(c, '#e87a29', [0, -15, 10, 0, 19, -4, 17, 4, 0, 9])
  poly(c, gold, [-20, 9, 0, 14, 20, 9, 20, 15, 0, 20, -20, 15])
  poly(c, deep, [0, -10, 9, 2, 0, 15, -9, 2], ink, 4)
  poly(c, mint, [0, -10, 8, 2, 0, 8, -8, 2])
  poly(c, pale, [0, -10, 0, 2, -8, 2])
  for (const d of [-1, 1]) box(c, d * 16 - 2, 0, 4, 5, pale)
  c.restore()
}
function cannon(c, s) {
  c.save()
  const fire =
    (s.live && s.step < 8 && s.charge < 0.23) || (s.part === 0 && s.charge >= 0.11 && s.charge < 0.2)
  const recoil = fire ? -8 : 0
  c.translate(recoil, -58)
  c.rotate(s.part === 3 ? 0.09 * (s.step - 12) : 0)
  poly(c, '#504463', [12, -10, 27, -16, 74, -14, 81, -9, 81, 10, 68, 14, 21, 18, 11, 12], ink, 6)
  poly(c, '#312447', [13, 4, 72, 1, 73, 12, 20, 17, 12, 11])
  poly(c, '#afa4c9', [16, -9, 35, -14, 74, -11, 74, -8, 20, -4])
  for (const x of [21, 56, 73]) {
    const h = x === 73 ? 20 : 16
    poly(c, bronze, [x - 4, -h, x + 5, -h, x + 8, 0, x + 5, h, x - 4, h, x - 1, 0], ink, 4)
    box(c, x - 3, -h, 8, 16, gold)
    box(c, x - 2, -h, 6, 4, pale)
    box(c, x, 6, 6, 6, '#e78b3e')
  }
  disk(c, 39, 0, 11, ink)
  disk(c, 39, 0, 8, bronze)
  disk(c, 38, -1, 7, s.sucking ? mint : gold)
  spark(c, 38, -2, 6, pale)
  poly(c, ink, [79, -17, 85, -12, 87, 0, 85, 12, 79, 17, 76, 0])
  box(c, 80, -12, 3, 23, s.sucking ? mint : '#965365')
  if (fire) {
    poly(c, '#ff983ada', [83, 0, 103, -34, 100, -11, 135, -18, 115, -3, 145, 3, 105, 10, 111, 27])
    spark(c, 98, 0, 20, pale)
  }
  c.restore()
}
function jets(c, s, time) {
  const heat = s.live ? 1 : 0.28
  for (const [x, y] of [
    [-45, -42],
    [-24, -34],
  ]) {
    const len = heat * (60 + 12 * Math.sin(time * 0.053 + x))
    c.save()
    c.translate(x, y)
    c.rotate(0.18)
    poly(c, '#fa692ec9', [-13, 0, -7, len * 0.66, -3, len * 0.48, 2, len, 12, len * 0.42, 14, 0])
    poly(c, gold, [-10, 0, 2, len * 0.73, 10, 0])
    poly(c, pale, [-7, 0, 2, len * 0.42, 7, 0])
    for (let i = 0; i < 4; i++) {
      const t = (time / 242 + i / 4) % 1
      box(c, Math.sin(i * 3.6 + x) * 10, len * t + 17, 3, 6, i % 2 ? pale : gold)
    }
    poly(c, '#62517e', [-13, -4, -11, -42, -4, -52, 5, -52, 12, -43, 13, -4], ink, 6)
    box(c, -9, -41, 6, 28, '#b5bbdc')
    box(c, 2, -44, 8, 32, '#3a3156')
    box(c, -11, -36, 22, 5, bronze)
    box(c, -11, -38, 19, 4, gold)
    box(c, -9, -28, 8, 11, deep)
    box(c, -8, -28, 6, 8, mint)
    poly(c, bronze, [-12, -13, 11, -13, 15, 0, -15, 0], ink, 4)
    box(c, -12, -11, 22, 6, gold)
    box(c, -12, -9, 13, 3, pale)
    box(c, -10, 0, 20, 3, mint)
    c.restore()
  }
}

function clap(c, s) {
  const [, , x, y, bx, by] = s.joints
  const unit = s.h / 116
  for (const [u, v, d] of [
    [x, y, 1],
    [bx, by, -1],
  ]) {
    const X = s.dx + unit * u,
      Y = -unit * v
    if (s.live || s.step === 3) {
      const t = 1 - s.t
      poly(c, '#ffe880aa', [
        X - 39 * t,
        Y - d * 36 * t,
        X - 2,
        Y - d * 15 * t,
        X + 13,
        Y + 3 * d,
        X - 12,
        Y - d * 11 * t,
      ])
    }
    // Four extended digits. Mirror the lower hand toward the upper one.
    c.save()
    c.translate(X, Y)
    c.scale(1, d)
    poly(c, '#ee8551', [-10, -5, 4, -11, 20, -7, 21, 7, 1, 9, -9, 5], ink, 4)
    for (let j = 0; j < 3; j++) {
      box(c, 3, -8 + 5 * j, 18 - 2 * Math.abs(j - 1), 4, '#ffbd62')
      box(c, 16, -8 + 5 * j, 5, 3, pale)
    }
    c.restore()
  }
  if (!s.live) return
  const [ax, ay, , ey] = s.strokes[0]
  c.save()
  c.translate(ax + 21, (ay + ey) * 0.5)
  const radius = 1.15 - 0.56 * s.t
  c.scale(radius, radius)
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    poly(c, i % 2 ? gold : pale, [11, -4, i % 2 ? 32 : 42, 0, 13, 3])
  }
  spark(c, 0, 0, 24, '#fffde8')
  c.restore()
}
function stamp(c, s) {
  if (!s.live) return
  const [, , foot, y] = s.strokes[0]
  if (s.falling) {
    for (let j = 0; j < 4; j++)
      poly(c, j % 2 ? gold : pale, [
        foot - 9 * j,
        y,
        foot - 6 * j - 8,
        y - 72 + j * 5,
        foot - 9 * j - 6,
        y - 6,
      ])
    return
  }
  const t = s.t
  const [left, , right] = s.strokes[1]
  for (const end of [left, right]) {
    const d = end - foot
    poly(c, '#e97c39', [foot, 2, foot + 0.24 * d, -12, foot + d * 0.53, -6, foot + 0.69 * d, -16, end, 1])
    poly(c, pale, [foot, -4, foot + 0.28 * d, -8, foot + d * 0.52, -3, end, 1, foot, 1])
    for (let j = 0; j < 4; j++) {
      const x = foot + (j + 0.5) * d * (0.14 + t * 0.13)
      const height = (j % 2 ? 44 : 27) * (1 - t * 0.8)
      poly(c, j % 2 ? gold : '#fc8d45', [x - 9, -2, x + 0.14 * d, -height, x + 8, -1])
      box(c, Math.round(x), -height - 9 - 12 * t, 6, 6, pale)
    }
  }
  spark(c, foot, y, 25 - 13 * t, pale)
}
export function drawLizard(c, f, s, time, dy, sprite) {
  const side = s.move === 'side'
  const joints = side ? sideJoints(0, s.sideStep) : s.move ? actionJoints(0, s) : null
  const [x, y] = joints ?? [sprite?.rootX ?? 0, sprite?.rootY ?? 0]
  const unit = s.h / 116
  const headX = s.dx + (x + 1) * unit,
    headY = dy + (14 - y) * unit
  if (side && s.part === 0) {
    const t = s.sideStep / 3
    crown(
      c,
      headX * (1 - t) + joints[2] * unit * t,
      headY * (1 - t) - (joints[3] + 12) * unit * t,
      0.61 + 0.3 * t,
      -t * 0.4,
    )
  } else if (!f.sideCd && !side) crown(c, headX, headY, unit * 0.52, -0.08)
  if (!s.lizard) return
  if (!['tilt', 'special', 'rise', 'low'].includes(s.move)) impactGear(c, s)
  if (s.move === 'tilt') clap(c, s)
  if (s.move === 'special') cannon(c, s)
  if (s.move === 'rise') jets(c, s, time)
  if (s.move === 'low') stamp(c, s)
}
export function drawLizardShot(c, type, time, life, vy, vx) {
  if (type === 'intake') {
    // Bands travel toward the barrel. Their envelope follows the suction field.
    poly(c, '#60f5de20', [0, -15, 204, -70, 267, -56, 304, 0, 267, 56, 204, 70, 0, 15])
    for (let i = 0; i < 6; i++) {
      const t = ((i + life / 80) % 6) / 6
      const x = 266 * t,
        h = 14 + 55 * t
      c.beginPath()
      c.ellipse(x, 0, 10 + 12 * t, h, 0.11, -1.7, 1.64)
      c.strokeStyle = i % 2 ? '#affff4df' : '#4ce4d6d1'
      c.lineWidth = 4 - 2 * t
      c.stroke()
    }
    for (let i = 0; i < 14; i++) {
      const t = ((i * 3.77 + life / 43) % 14) / 14
      const x = 13 + t * 268,
        y = Math.sin(i * 2.9 + t) * (14 + t * 61)
      poly(c, i % 2 ? mint : pale, [x - 8, y, x + 20, y * (1 + 0.17 * t) - 2, x + 6, y + 2])
    }
    return
  }
  if (type === 'return') {
    for (let i = 0; i < 5; i++)
      box(c, -49 - (i % 3) * 9, i * 8 - 15, 28 + i * 4, 3, i % 2 ? '#ffb539b0' : '#fff5b1cd')
    crown(c, 0, 0, 1.06, 0.29 * Math.sin(life * 0.024))
    spark(c, 17, -16, 8 + Math.sin(life * 0.018) * 4, pale)
    return
  }
  c.rotate(Math.atan2(vy, Math.abs(vx)))
  poly(c, '#ff79269a', [-90, 0, -14, -19, 0, -17, 0, 17, -14, 19])
  poly(c, gold, [-55, -3, -11, -17, -4, 11])
  disk(c, 0, 0, 24, ink)
  disk(c, 0, 0, 21, '#372942')
  disk(c, -3, -4, 17, '#685b85')
  disk(c, -1, 0, 14, '#443853')
  poly(c, '#b6b6db', [-17, -6, -13, -14, -6, -17, 1, -15, -9, -10])
  box(c, -13, -13, 6, 4, '#fff6de')
  c.rotate(-life * 0.014)
  poly(c, bronze, [-21, -3, 21, -3, 21, 4, -21, 4])
  box(c, -20, -3, 40, 4, gold)
  disk(c, 0, 0, 7, ink)
  disk(c, 0, 0, 5, mint)
}

// Local axis follows the live bone, including the long tail and
// telescoping gauntlet. No second timer for the contact flash.
function along(c, stroke, draw) {
  const [x, y, u, v, r] = stroke
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(v - y, u - x))
  draw(Math.hypot(u - x, v - y), r)
  c.restore()
}
function impactGear(c, s) {
  const { move, t, strokes } = s
  const bright = '#ff934a'
  if (move === 'follow') {
    const [, , x, y] = s.joints
    spark(c, (x * s.h) / 116, (-y * s.h) / 116, 8 + 16 * Math.sin(t * Math.PI), mint)
    return
  }
  if (move === 'power') {
    const [, , fx, fy] = s.joints
    const size = strokes[1]?.[4] ?? 23
    const offset = strokes[1]?.[2] ?? s.dx + (fx * s.h) / 116
    c.save()
    c.translate(offset, (-fy * s.h) / 116)
    c.scale(size / 34, size / 34)
    poly(
      c,
      '#643b55',
      [-53, -19, -21, -22, -8, -29, 20, -26, 29, -14, 29, 18, 12, 28, -16, 24, -26, 19, -53, 15],
      ink,
      7,
    )
    for (let j = 0; j < 3; j++) {
      const left = -16 + j * 2,
        top = -25 + j * 15
      poly(
        c,
        j === 0 ? pale : gold,
        [left, top, 21, top, 29, top + 7, 25, top + 16, left - 2, top + 14],
        ink,
        4,
      )
      box(c, left, top + 10, 35, 4, bronze)
    }
    box(c, -47, -18, 9, 32, gold)
    poly(c, mint, [-46, 0, -34, -13, -19, 0, -34, 13], ink, 4)
    if (s.live) spark(c, 31, 0, 30 - 15 * t, pale)
    c.restore()
    return
  }
  if (!s.live || !strokes.length) return
  if (move === 'backAir') {
    const [, , x, y] = strokes[1]
    c.save()
    c.translate(x, y)
    c.rotate((t - 0.5) * -1.4)
    poly(c, bronze, [-18, -17, 16, -21, 26, -12, 32, 8, 11, 24, -19, 16, -25, 3], ink, 6)
    for (let i = -1; i <= 1; i++) {
      box(c, -20, i * 11 - 5, 25 - i * 3, 9, gold)
      box(c, -20, i * 11 - 5, 5, 6, pale)
    }
    poly(c, mint, [6, -1, 14, -10, 22, 1, 13, 9], ink, 3)
    c.restore()
    return
  }
  if (move === 'aerial') {
    const [, , u, v, r] = strokes[0]
    c.save()
    c.translate(u - 6, v)
    c.scale(r / 39, r / 39)
    // Outward-curving plates form one belly, with legs and arms tucked behind.
    poly(
      c,
      '#c76b35',
      [-35, -26, -9, -38, 21, -32, 36, -20, 42, -3, 40, 15, 25, 30, -2, 34, -28, 25, -36, 12],
      ink,
      6,
    )
    poly(c, '#ffe393', [-32, -24, -8, -36, 21, -30, 34, -18, 38, -1, 34, 14, 21, 24, -6, 26, -23, 17, -31, 2])
    for (const y of [-16, 0, 14]) {
      const inset = Math.round(Math.abs(y) * 0.41)
      poly(c, '#c67939', [-26, y, 11, y + 3, 38 - inset, y - 4, 37 - inset, y + 1, 10, y + 8, -26, y + 4])
    }
    poly(c, pale, [-18, -27, 1, -33, 23, -26, 32, -17, 8, -24])
    spark(c, 27, -15, 11, pale)
    c.restore()
    return
  }
  if (move === 'dashAttack') {
    const [x, y, u, v] = strokes[0]
    c.save()
    c.translate((x + u) / 2, (y + v) / 2)
    c.scale(1.19, 0.84)
    c.rotate(-1.25)
    for (let i = 0; i < 5; i++) {
      poly(c, i % 2 ? gold : bright, [48, -14, 69, -11, 76, 0, 66, 12, 48, 13, 55, 0], ink, 3)
      poly(c, i % 2 ? mint : pale, [63, -7, 74, 0, 64, 8, 68, 0])
      c.rotate(tau / 12)
    }
    c.restore()
    return
  }
  if (move === 'downPower') {
    for (const seg of strokes.slice(1))
      along(c, seg, (len) => {
        poly(c, bright, [0, 1, len * 0.34, -16, len * 0.42, -12, len * 0.67, -24, len + 14, 6, 0, 8])
        poly(c, pale, [4, 4, len * 0.43, -2, len * 0.55, 2, len + 15, 0, len, 7])
        for (let j = 0; j < 4; j++) box(c, ((j + 0.3) * len) / 4, -16 - ((j * 41) % 23) * (1 - t), 7, 5, gold)
      })
    return
  }
  if (move === 'upAir' || move === 'upPower') {
    const [x, y, u, v, r] = strokes.at(-1)
    const center = (x + u) / 2,
      top = Math.min(y, v)
    for (let i = -2; i <= 2; i++) {
      const xx = center + i * 14
      poly(
        c,
        i === 0 ? mint : gold,
        [xx - 9, top + 3, xx + 6 * i, top - r + Math.abs(i) * 5, xx + 10, top + 3],
        ink,
        2,
      )
    }
    if (move === 'upAir')
      for (const side of [-1, 1]) poly(c, '#ffcf5da3', [side * 40, -60, side * 24, 20, side * 25, -50])
    return
  }
  if (move === 'dive') {
    for (const [x, y, u, v] of strokes) {
      poly(
        c,
        '#b3443a',
        [x - 11, y - 4, x + 8, y - 4, u + 9, v - 9, u + 18, v - 4, u + 18, v + 6, u - 9, v + 6],
        ink,
        5,
      )
      box(c, u - 10, v - 12, 20, 6, gold)
      box(c, u - 9, v, 27, 5, bronze)
      for (let i = 0; i < 3; i++)
        poly(c, pale, [u + 8 * i - 4, v + 1, u + 8 * i + 3, v + 9, u + 8 * i + 4, v + 1])
      if (t < 0.43) box(c, u - 16, v - 28, 3, 22, pale)
    }
    return
  }
  for (const seg of strokes)
    along(c, seg, (len, r) => {
      const side = move === 'upTilt' ? -1 : 1
      c.scale(1, side)
      poly(c, '#ff8e38b3', [-7, r * 0.5, len * 0.78, r, len + r, 5, len, r * 0.53])
      poly(c, pale, [len * 0.44, r * 0.9, len + r, 0, len + 1, r * 0.82])
      if (move === 'sweep' || move === 'jab3' || move === 'forwardAir')
        for (let i = 0; i < 3; i++)
          poly(c, gold, [len - 8, -r + i * 10, len + 13, -r + 5 + i * 10, len - 6, -r + 10 + i * 10], ink, 2)
      else spark(c, len, 0, 13, pale)
    })
}
