import { poly, disk, box, spark } from './pixel.js'

const ink = '#211127',
  white = '#fffbda',
  gold = '#ffb63e',
  aqua = '#78fff5',
  pink = '#ff7ebc',
  lava = '#ff5527'
const tau = 2 * Math.PI
const shots = new Set(['ember', 'flare', 'forge', 'kiln', 'needle', 'quarry', 'flarePunch', 'trap'])
export function hasGear(type, kind) {
  return shots.has(type) || (kind === 4 && type === 'hook') || (kind === 6 && type === 'seek')
}
function flame(c, x, y, r, time) {
  c.save()
  c.translate(x, y)
  c.scale(r / 20, r / 20)
  const f = Math.sin(time * 0.04) * 8
  poly(c, '#f63624', [
    -59 - f,
    -13,
    -24,
    -12,
    -32,
    -23,
    8,
    -15,
    21,
    -3,
    16,
    13,
    -2,
    21,
    -41,
    17,
    -28,
    9,
    -71 + f,
    6,
    -30,
    1,
  ])
  poly(c, gold, [-43, -11, -12, -7, -18, -17, 14, -8, 18, 6, 1, 16, -37, 8, -17, 1])
  poly(c, white, [-16, -3, 8, -9, 14, 2, 6, 11, -8, 8, -20, 4, -7, 2])
  box(c, -44 + f, 15, 5, 6, gold)
  box(c, -57 - f, -19, 8, 4, lava)
  c.restore()
}
function fist(c, burning) {
  const main = burning ? '#eb3348' : '#77668f',
    light = burning ? gold : '#b8afd0'
  poly(
    c,
    main,
    [-41, -13, -25, -23, -5, -27, 20, -23, 31, -11, 29, 13, 16, 19, 1, 31, -24, 21, -36, 12],
    ink,
    6,
  )
  for (let j = -1; j <= 1; j++) {
    const y = j * 14,
      x = 29 - 4 * Math.abs(j)
    poly(c, main, [0, y - 6, x - 6, y - 7, x, y - 2, x - 1, y + 6, 3, y + 6], ink, 4)
    box(c, 3, y - 6, x - 8, 4, light)
  }
  box(c, -29, -16, 9, 31, light)
  poly(c, burning ? aqua : '#ffd173', [-26, 0, -13, -14, 0, 0, -13, 14], ink, 4)
}
export function gearShot(c, type, radius, life, time, vx, vy, live) {
  switch (type) {
    case 'ember':
    case 'flare':
      c.rotate(Math.atan2(vy, Math.abs(vx)))
      flame(c, 0, 0, radius, time)
      break
    case 'forge':
    case 'kiln': {
      const h = live[0] ? -live[0][3] + 29 : 18
      for (const j of [-1, 1, 0]) {
        const x = j * 27,
          top = -h * (j ? 0.64 : 1)
        poly(
          c,
          '#d84223',
          [
            x - 24,
            -3,
            x - 18,
            top * 0.58,
            x - 27,
            top * 0.76,
            x,
            top,
            x + 6,
            top * 0.5,
            x + 15,
            top * 0.83,
            x + 20,
            -5,
          ],
          ink,
          3,
        )
        poly(c, gold, [x - 17, -1, x - 9, top * 0.46, x + 1, top * 0.91, x + 16, -3])
        poly(c, white, [x - 10, -1, x, top * 0.55, x + 6, -2])
        box(c, x - 7, top - 20, 8, 6, white)
      }
      break
    }
    case 'needle':
      c.rotate(Math.atan2(vy, Math.abs(vx)))
      poly(c, pink, [-52, 1, -6, -5, 1, -9, 20, 0, 1, 9, -6, 5], ink, 3)
      poly(c, white, [-25, 0, 0, -3, 15, 0, 0, 4])
      spark(c, 1, 0, 7, white)
      break
    case 'quarry':
      poly(c, '#847896', [-83, 15, -36, -25, 23, -30, 39, 0, -7, 37, -72, 30], ink, 7)
      c.scale(1.48, 1.48)
      fist(c, false)
      for (const x of [-42, 14, 32]) box(c, x, -31 + Math.sin(x + life * 0.031) * 7, 7, 7, gold)
      break
    case 'flarePunch':
      flame(c, -10, 0, 39, time)
      fist(c, true)
      spark(c, 32, 0, 19, white)
      break
    case 'hook':
      c.rotate(-0.05)
      box(c, -101, -5, 114, 10, ink)
      box(c, -98, -3, 104, 5, '#9ac638')
      poly(c, '#6adc72', [-21, -17, 30, 0, -21, 17, -9, 1], ink, 5)
      poly(c, white, [-17, -13, 31, 0, -4, 0])
      box(c, -15, -5, 7, 11, gold)
      break
    case 'trap':
      for (let i = 0; i < 3; i++) {
        c.save()
        c.rotate(time * 0.03 + (i * tau) / 3)
        poly(c, '#509edc', [0, -13, 12, -25, 35, -18, 41, 1, 23, -7, 13, 12], ink, 4)
        box(c, 23, -16, 8, 4, aqua)
        c.restore()
      }
      disk(c, 0, 0, 19, ink)
      disk(c, 0, 0, 14, aqua)
      disk(c, 0, 0, 10, '#3468a6')
      spark(c, 0, 0, 9, white)
      break
    case 'seek':
      c.rotate(Math.atan2(vy, Math.abs(vx)))
      poly(c, aqua, [-38, 0, -12, -10, -12, 10])
      poly(c, '#4a9ec8', [-13, -7, -18, -19, 6, -15, 20, 0, 6, 15, -18, 19, -13, 7], ink, 5)
      disk(c, 2, 0, 11, ink)
      disk(c, 4, 0, 7, aqua)
      disk(c, 6, -2, 4, white)
      break
  }
}

function bow(c, p) {
  const draw = 15 + p * 34
  poly(c, '#8c543e', [18, -62, 34, -39, 46, -15, 46, 18, 30, 47, 11, 64, 31, 24, 37, 0, 29, -27], ink, 4)
  for (const s of [-1, 1]) {
    poly(c, '#95e56f', [38, 19 * s, 45, 46 * s, 22, 66 * s, 30, 47 * s], ink, 4)
    poly(c, white, [17, 59 * s, -draw, 0, -draw + 2, 0, 19, 59 * s])
  }
  box(c, -draw, -2, 89, 4, gold)
  poly(c, '#d2ffb7', [86 - draw, -9, 108 - draw, 0, 86 - draw, 9])
  spark(c, 41, 0, 8 + p * 7, white)
}
function sword(c, angle, heat) {
  c.save()
  c.rotate(angle)
  box(c, -4, -24, 8, 52, ink)
  poly(c, '#7984a6', [-12, -12, -14, -103, 0, -127, 14, -103, 12, -12], ink, 5)
  poly(c, '#e0f3ff', [0, -120, 11, -102, 10, -17, 1, -17])
  box(c, -2, -93, 5, 75, heat ? lava : '#535377')
  poly(c, gold, [-22, -16, 0, -24, 22, -17, 24, -10, 0, -15, -22, -10], ink, 4)
  disk(c, 0, -18, 7, ink)
  disk(c, 0, -18, 5, heat ? lava : aqua)
  c.restore()
}
export function equipment(c, kind, s, f, time) {
  const { move, t, part, live } = s
  if (!move) return
  const charge = f.attack?.charge || 0
  const special = move === 'special'
  c.save()
  c.translate(s.dx, s.dy)
  if (kind === 1 && (special || move === 'follow')) {
    const plant = special && part !== 0
    c.translate(plant ? 43 : 24, plant ? -30 : -53)
    if (plant) c.scale(1, 0.42)
    sword(c, special ? (plant ? 2.76 : -0.6 - charge * 0.22) : 1.01 - t * 1.6, charge > 0.1 || live)
    if (charge > 0.18)
      for (let i = 0; i < 6; i++) spark(c, -19 - i * 7, -25 - i * 10, 4 + charge * 6, i % 2 ? gold : lava)
  } else if (kind === 2 && special) {
    poly(c, '#b33926', [19, -87, 42, -82, 42, -73, 21, -70], ink, 3)
    if (charge > 0.08 || live) {
      const size = 1 - charge * 0.4
      flame(c, 52 + 11 * size, -76, (17 + Math.sin(time * 0.045) * 2) * size, time)
    }
  } else if (kind === 3 && special) {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(39, -53 + 16 * side)
      c.rotate(side * -0.13)
      poly(c, '#6e448b', [-24, -7, 19, -10, 24, 7, -18, 9], ink, 5)
      box(c, 0, -8, 14, 5, pink)
      box(c, 15, -11, 6, 19, gold)
      if ((Math.floor(charge * 10) % 2 ? 1 : -1) === side) spark(c, 27, 0, 14, white)
      c.restore()
    }
  } else if (kind === 4 && special) {
    c.translate(4, -55)
    c.rotate(s.drawAngle || 0)
    bow(c, s.draw ?? (part === 0 ? charge : 0))
    if (charge >= 0.54 && part === 0) spark(c, 72 - 28 * charge, 0, 6 + 5 * charge, white)
  } else if (kind === 5 && special) {
    c.translate(part === 0 ? -18 : 49, -59)
    c.rotate(part === 0 ? -0.64 : 0)
    c.scale(0.68 + charge * 0.51, 0.68 + charge * 0.51)
    fist(c, false)
    if (charge > 0.33) spark(c, 4, -17, 13, gold)
  } else if (kind === 6 && (special || move === 'follow')) {
    c.translate(19, -55)
    c.rotate((s.angle || 0) * 0.39)
    if (special && charge > 0.35) {
      box(c, 6, -4, 21, 8, '#6accef')
      box(c, 9, -1, 20, 2, white)
      spark(c, 29, 0, 5, white)
    }
    disk(c, 0, 0, 13, ink)
    disk(c, 0, 0, 10, '#517bb8')
    disk(c, 0, 0, 6, aqua)
    spark(c, 5, 0, 6 + charge * 21, white)
  } else if (kind === 7 && special) {
    c.translate(part === 0 ? -24 : 58, part === 0 ? -67 : -48)
    if (charge > 0.18 || live) flame(c, -12, 0, 18 + charge * 12, time)
    c.scale(0.63 + charge * 0.22, 0.63 + charge * 0.22)
    fist(c, true)
  }
  if (kind === 6 && move === 'rise')
    for (const x of [-19, 19]) {
      poly(c, '#30caf2', [x - 13, -20, x, 39 + 12 * Math.sin(time * 0.05), x + 14, -20])
      poly(c, white, [x - 7, -20, x, 21, x + 7, -20])
    }
  c.restore()
}
