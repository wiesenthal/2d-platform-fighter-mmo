import { poly, disk, box, spark } from './pixel.js'
const ink = '#21142f',
  cream = '#fff6ce',
  amber = '#ffb940',
  blood = '#b9324c',
  mint = '#5ff7ef',
  rose = '#ff78d8'
const tau = 2 * Math.PI
const wrap = new Set([
  'scale',
  'greave',
  'stone',
  'silk',
  'strut',
  'haft',
  'bow',
  'string',
  'vine',
  'trail',
  'arc',
  'jet',
  'spur',
  'fault',
  'root',
])
const finish = new Set(['blade', 'cleaver', 'knuckle', 'scale', 'skate', 'axe', 'jet', 'heel', 'point'])
// The plates rotate inside the spines. All dimensions come from the shell capsule.
function shell(c, rotation) {
  c.rotate(-rotation)
  disk(c, 0, 0, 20, ink)
  disk(c, 0, 0, 18.7, '#eef5ad')
  disk(c, 0, 0, 16.8, '#103c53')
  for (let i = 0; i < 6; i++) {
    poly(c, i % 2 ? '#2e9785' : '#48bc94', [6, -4, 13, -8, 16, -1, 14, 7, 7, 4])
    poly(c, '#95ebaf', [13, -7, 16, -1, 14, 4, 13, -1])
    poly(c, '#ffde87', [8, -2, 13, 0, 8, 2])
    c.rotate(tau / 6)
  }
  poly(c, '#156d70', [-7, -1, -4, -7, 4, -7, 8, 0, 4, 7, -4, 7], ink, 1.5)
  poly(c, '#9bf3af', [-5, 0, 0, -6, 5, 0, 0, 5])
  poly(c, cream, [-5, 0, 0, -6, 0, -1, 0, 5])
}
function piece(c, part, L, t, k, rotation) {
  const p = (color, path, stroke = ink, width = 4) => poly(c, color, path, stroke, width)
  const wave = Math.sin(t * pi),
    flash = t < 0.24 ? cream : amber
  switch (part) {
    case 'reef':
      shell(c, rotation ?? t * 1.5 * tau)
      break
    case 'fin':
      p('#195766', [-8, -14, L + 7, -17, L + 16, -9, L + 13, 12, L - 1, 17, -10, 9])
      poly(c, '#49d3b6', [-5, -12, L + 6, -14, L + 9, -6, L - 3, 1, -7, 3])
      box(c, L - 5, -14, 6, 28, amber)
      for (let j = -1; j <= 1; j++) p(cream, [L + 5, j * 9 - 4, L + 20, j * 10, L + 5, j * 9 + 4], ink, 2)
      break
    case 'crest':
      p('#175267', [-6, -17, L + 5, -19, L + 14, -9, L + 16, 0, L + 14, 9, L + 5, 19, -6, 17, 0, 0])
      poly(c, '#3fbe9e', [0, -15, L + 4, -15, L + 12, -6, L + 10, 8, L - 4, 3])
      p(amber, [L - 5, 0, L + 7, -10, L + 21, 0, L + 7, 10], ink, 2)
      poly(c, mint, [L - 1, 0, L + 7, -6, L + 16, 0, L + 7, 6])
      spark(c, L + 9, -2, 5, cream)
      break
    case 'cleaver':
    case 'blade': {
      const stone = part === 'cleaver'
      const edge = stone ? '#936cbb' : '#7e91bb',
        steel = stone ? '#513776' : '#c5deff'
      p(steel, [-2, -9, L * 0.22, -15, L - 3, -18, L + 15, -6, L + 9, 13, L * 0.38, 15, 0, 9])
      poly(c, edge, [0, 0, L - 4, -2, L + 15, -6, L + 9, 12, L * 0.4, 15, 0, 8])
      poly(c, stone ? '#e0bdff' : '#ffffff', [8, -10, L * 0.22, -15, L - 3, -17, L + 11, -7, L - 9, -11])
      poly(c, stone ? '#9bf578' : amber, [9, -2, L * 0.5, -4, L - 8, -1, L * 0.6, 2, 9, 2])
      if (stone) {
        p(
          '#392849',
          [L * 0.37, -12, L * 0.45, -5, L * 0.39, 2, L * 0.52, 10, L * 0.45, 3, L * 0.49, -8],
          null,
        )
        for (let i = 1; i <= 3; i++)
          p('#d5fd8b', [(L * i) / 5, -7, (L * i) / 5 + 7, 0, (L * i) / 5, 7, (L * i) / 5 - 7, 0], ink, 2)
      } else {
        p('#a44730', [-30, -5, 6, -5, 6, 5, -30, 5])
        box(c, -7, -12, 12, 23, amber)
        spark(c, 7, 0, 10, cream)
      }
      break
    }
    case 'hilt':
    case 'pommel':
      p('#995230', [-10, -9, 4, -15, L - 7, -14, L + 11, -6, L + 8, 11, L - 5, 15, 2, 10])
      poly(c, amber, [-7, -9, 6, -15, L - 7, -14, L + 9, -6, L, 0, 4, -5])
      disk(c, L / 2, 0, 12, ink)
      disk(c, L / 2, 0, 8, blood)
      spark(c, L / 2 - 3, -4, 6, cream)
      break
    case 'talon':
    case 'spur':
      p('#f1b767', [-6, -9, 3, -18, L, -11, L + 15, 0, L - 9, 12, -4, 15])
      poly(c, cream, [-3, -9, 3, -17, L, -11, L + 15, 0, L - 9, 1])
      break
    case 'scale':
    case 'stone':
    case 'greave':
    case 'strut': {
      const plate =
        part === 'scale' ? '#30a484' : part === 'stone' ? '#865ea5' : part === 'strut' ? '#566fa1' : '#cd3447'
      p(plate, [-8, -12, L * 0.35, -15, L + 8, -14, L + 13, 0, L + 6, 14, 7, 14, -10, 7])
      box(c, 2, -13, L - 2, 5, '#fff8df99')
      box(c, L * 0.58, -15, Math.min(10, L * 0.15), 30, amber)
      box(c, L * 0.58, -15, Math.min(10, L * 0.15), 7, cream)
      poly(c, '#2818366f', [0, 4, L + 8, 2, L + 4, 12, 2, 13])
      break
    }
    case 'leaf':
      p('#257456', [-6, -9, 6, -19, L * 0.55, -17, L + 15, -7, L * 0.84, 7, L * 0.35, 16, 1, 11])
      poly(c, '#bcf595', [1, -15, L * 0.62, -14, L + 15, -7, L * 0.6, -3, 4, 2])
      poly(c, cream, [3, 10, L * 0.42, 6, L + 14, -7, L * 0.83, 6, L * 0.35, 15])
      p(amber, [-4, -21, 6, -29, 12, -8, 11, 8, 3, 24, -5, 16], ink, 3)
      disk(c, 5, 0, 6, '#f88237')
      break
    case 'string':
      box(c, 0, -4, L, 8, cream)
      break
    case 'vine':
    case 'clasp':
      p('#349568', [-7, -7, L * 0.28, -15, L + 6, -9, L + 6, 7, L * 0.37, 14, -7, 10], ink, 4)
      poly(c, '#d2fc9c', [-3, -5, L * 0.26, -12, L + 4, -6, L * 0.72, -1])
      disk(c, 0, 0, 13, ink)
      disk(c, 0, 0, 8, amber)
      if (part === 'clasp') {
        p('#75d871', [L - 25, -8, L - 12, -19, L + 18, 0, L - 12, 19, L - 26, 5])
        poly(c, cream, [L - 21, -8, L - 12, -16, L + 17, 0, L - 8, -4])
        disk(c, L - 10, 0, 6, amber)
      } else poly(c, '#99d151', [L * 0.32, 8, L * 0.67, 23, L * 0.74, 8])
      break
    case 'axe': {
      p('#cde7da', [-14, 1, -8, -20, L * 0.48, -12, L + 9, -19, L + 15, 5, L * 0.8, 17, L * 0.26, 16])
      poly(c, '#287159', [-7, -12, L * 0.48, -8, L + 8, -13, L + 10, 1, L * 0.61, 10, 3, 8])
      poly(c, cream, [-12, 1, L * 0.21, 10, L * 0.74, 11, L + 13, 2, L * 0.8, 17, L * 0.26, 15])
      p(amber, [L / 2 - 9, 0, L / 2, -12, L / 2 + 10, 0, L / 2, 10], ink, 3)
      break
    }
    case 'point':
      p('#70cc79', [-22, 0, 2, -16, L + 16, 0, 1, 16])
      poly(c, cream, [-18, 0, 1, -15, L + 16, 0, 2, -4])
      poly(c, '#246467', [-6, 0, L + 10, 0, 0, 12])
      p(amber, [-4, 0, 6, -8, 16, 0, 6, 8], ink, 2)
      break
    case 'haft':
    case 'bow': {
      p('#b9683c', [0, -9, L, -12, L + 5, 10, 0, 9])
      box(c, 1, -8, L, 4, '#ffe4a3')
      for (const u of [0.14, 0.69, 0.79]) box(c, L * u, -13, 13, 27, amber)
      if (part === 'bow') {
        p('#96ee91', [L * 0.21, 0, L * 0.72, -17, L + 15, -2, L * 0.74, -6, L * 0.5, 4])
        box(c, L * 0.12, 10, L * 0.8, 3, cream)
      }
      break
    }
    case 'knuckle': {
      p('#614580', [-19, -9, -8, -18, 10, -17, 19, -5, 16, 13, 2, 18, -15, 12], ink, 3)
      for (let j = -1; j <= 1; j++) {
        const y = j * 9,
          x = 18 - 3 * Math.abs(j)
        p('#ba96d9', [-2, y - 4, x - 3, y - 5, x, y + 1, x - 4, y + 4, 0, y + 4], ink, 2)
        box(c, 2, y - 4, x - 6, 2, cream)
      }
      poly(c, '#bdff82', [-16, -1, -9, -10, -3, 0, -9, 7])
      break
    }
    case 'root':
    case 'shard':
    case 'fault': {
      const root = part === 'root'
      p(root ? '#24806c' : '#6c5594', [-5, -14, L * 0.38, -19, L * 0.54, -9, L + 17, 0, L * 0.65, 16, 0, 13])
      poly(c, root ? '#90e97c' : '#bd9ad9', [-3, -11, L * 0.39, -18, L * 0.56, -8, L + 17, 0, L * 0.4, -3])
      poly(c, root ? cream : '#cbff72', [L * 0.24, -5, L + 12, 0, L * 0.35, 2])
      break
    }
    case 'silk':
    case 'trail':
    case 'arc': {
      const color = part === 'trail' ? '#ffa839' : part === 'arc' ? mint : rose
      poly(c, ink, [-11, -2, L * 0.4, -18, L + 6, -8, L + 9, 9, L * 0.3, 12])
      poly(c, color, [-8, 1, L * 0.4, -14, L + 7, -6, L + 7, 4, L * 0.32, 8])
      poly(c, cream, [0, 2, L * 0.4, -9, L + 2, -2, L * 0.4, -4])
      break
    }
    case 'needle':
      c.rotate(3 * t)
      poly(c, rose, [-17, 0, -1, -19, 19, 0, 0, 19], ink, 3)
      spark(c, 0, 0, 15, cream)
      break
    case 'jet': {
      poly(c, '#4197ef', [
        -6,
        -14,
        L * 0.34,
        -11,
        L * 0.52,
        -19,
        L * 0.46,
        -9,
        L + 18,
        -2,
        L * 0.55,
        11,
        L * 0.67,
        17,
        2,
        11,
      ])
      poly(c, mint, [
        -2,
        -10,
        L * 0.37,
        -7,
        L * 0.57,
        -13,
        L * 0.51,
        -4,
        L + 9,
        -2,
        L * 0.69,
        5,
        L * 0.32,
        13,
        0,
        6,
      ])
      poly(c, '#ffffff', [0, -5, L * 0.44, -6, L * 0.85, 0, L * 0.32, 4, 0, 8])
      break
    }
    case 'clamp':
      p('#7c85c5', [-7, -12, L * 0.53, -16, L + 10, -13, L + 14, 9, L, 16, -7, 12])
      box(c, L * 0.48, -15, L * 0.52 + 9, 25, k === 6 ? '#67effa' : amber)
      box(c, L * 0.53, -14, L * 0.45 + 6, 6, cream)
      break
    case 'glove':
    case 'skate':
    case 'heel':
    case 'boot': {
      const plate = k === 7 ? '#d12949' : k === 3 ? '#a22d91' : '#547688'
      const light = k === 3 ? rose : k === 7 ? '#ff7843' : amber
      p(plate, [-4, -11, L * 0.51, -13, L - 6, -18, L + 10, -13, L + 17, -3, L + 17, 10, L * 0.29, 13, -8, 9])
      poly(c, light, [-3, -10, L * 0.5, -12, L - 6, -17, L + 9, -12, L + 14, -3, L - 7, -6, L * 0.37, -3])
      box(c, L * 0.6, -14, 7, 24, amber)
      if (part === 'glove') {
        for (let j = 0; j < 3; j++) box(c, L - 1, -12 + 8 * j, 14, 3, cream)
      } else {
        p(k === 3 ? '#603776' : '#2f3e59', [L * 0.25, 7, L + 16, 5, L + 12, 16, L * 0.23, 15], ink, 3)
        poly(c, k === 3 ? rose : mint, [L * 0.11, 12, L + 14, 9, L + 12, 14, L * 0.08, 15])
        if (k === 3) p(rose, [L * 0.33, 15, L * 0.48, 15, L * 0.25, 23], ink, 2)
      }
      break
    }
  }
  if (finish.has(part) && part !== 'axe') spark(c, L + 5, -7, 3 + 6 * wave, flash)
}
const pi = Math.PI
// Draw long trails and hafts behind the body. Paint striking limbs in front.
function edgeTrail(c, [x, y, angle, length, sweep], green) {
  if (!sweep) return
  // A tapered strip along the trailing edge. Only the steel can strike.
  c.save()
  c.translate(x, y)
  for (const [offset, width, color] of [
    [0, 0.21, green ? '#25bc8467' : '#ff54286b'],
    [0.01, 0.08, green ? '#9cee79' : '#ffb13a'],
    [0.14, 0.023, cream],
  ]) {
    const strip = []
    for (let i = 0; i <= 6; i++) {
      const t = i / 6
      const a = angle - sweep * t
      const r = length * (1 - offset - 0.22 * t * t)
      const u = Math.cos(a),
        v = -Math.sin(a)
      strip.push(u * r, v * r)
      const inside = r - width * length * (1 - t)
      strip.unshift(u * inside, v * inside)
    }
    poly(c, color, strip)
  }
  c.restore()
}

export function strikeArt(c, s, k, front) {
  if (!front && s.arc) edgeTrail(c, s.arc, k === 4)
  for (let i = 0; i < s.parts.length; i++) {
    const part = s.parts[i]
    if (wrap.has(part) === front) continue
    const [x, y, u, v, r] = s.strokes[i]
    const factor = r / 20
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(v - y, u - x))
    c.scale(factor, factor)
    piece(c, part, Math.hypot(u - x, v - y) / factor, s.t, k, s.rotation)
    c.restore()
  }
}
