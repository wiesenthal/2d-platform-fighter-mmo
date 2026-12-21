// World-space capsules form both the weapon silhouette and its entire contact area.
// Build in the weapon's local coordinates, then aim that shape for this input.
export function traceWeapon(sample, spec, y, reach, charge, size) {
  const { move, t, dx, dy } = sample
  if (move === 'special' || move === 'low' || move === 'side' || move === 'follow') return false
  const { weapon, flight, ground, beats } = spec.discipline
  const form = spec.style.form
  const wave = Math.sin(t * Math.PI),
    cycle = t * Math.PI * 2
  const heavy = move.endsWith('Power') || move === 'power'
  const width = size * (heavy ? 1.18 + charge * 0.33 : move === 'jab1' ? 0.81 : move === 'jab3' ? 1.15 : 1)
  const swing = (angle, scale = 1, sign = 1, level = y + dy, offset = dx * 0.48) => {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      L = reach * scale,
      h = Math.min(1.32, L / 110) * size
    // Widths are absolute. Long weapons can have thin shafts and a large sweet spot.
    const line = (a, b, x, v, r) =>
      sample.strokes.push([
        offset + sign * (a * L * c - b * h * s),
        level + a * L * s + b * h * c,
        offset + sign * (x * L * c - v * h * s),
        level + x * L * s + v * h * c,
        r * width,
      ])
    const dot = (a, b, r) => line(a, b, a, b, r)
    const pair = [-1, 1]
    const open = 1 - wave
    switch (weapon) {
      case 'fox': {
        // two cutting edges cross, then peel apart
        for (const i of pair) {
          const v = i * (t - 0.5) * 64
          line(0.08, -v * 0.8, 0.68, v * 0.37 - 8, 11)
          line(0.68, v * 0.37 - 8, i === 1 ? 1 : 0.87, v - 4, 6)
        }
        break
      }
      case 'bell': {
        const lift = 22 - 41 * wave
        line(0.03, 7, 0.65, lift, 11)
        dot(0.75, lift, 28)
        line(0.91, lift - 31, 0.91, lift + 31, 8)
        dot(1.035, lift, 9)
        break
      }
      case 'wave':
        for (let i = 0; i < 6; i++) {
          const a = i / 6,
            b = a + 1 / 6
          line(a, 21 * Math.sin(cycle - a * 6), b, 21 * Math.sin(cycle - b * 6), 10 + i * 1.37)
        }
        line(1, 21 * Math.sin(cycle - 6), 0.83, -29 * wave, 10)
        break
      case 'quill':
        for (const i of [-1, 0, 1]) {
          const v = (13 + 27 * wave) * i
          line(0.23, v * 0.22, 0.72, v * 0.82, 8)
          line(0.72, v * 0.82, 1.11 - 0.18 * Math.abs(i), v - 9, 4)
        }
        break
      case 'bloom':
        line(0.09, 9, 0.78, 0, 6)
        for (let i = 0; i < 5; i++) {
          const a = cycle * 0.5 + i * Math.PI * 0.4
          line(0.78, 0, 0.78 + Math.cos(a) * (0.1 + 0.17 * wave), Math.sin(a) * (13 + 18 * wave), 10)
        }
        dot(0.78, 0, 13)
        break
      case 'coin':
        for (let i = 0; i < 3; i++) {
          const a = cycle + (i * Math.PI * 2) / 3
          dot(0.62 + Math.cos(a) * 0.35, Math.sin(a) * 30, 14)
        }
        break
      case 'hammer': {
        const tilt = (0.5 - t) * 0.32
        line(-0.05, 0, 0.86, 0, 8)
        line(0.83 - tilt, -26, 0.83 + tilt, 26, 23)
        line(0.69 + tilt, 30, 0.98 + tilt, 30, 9)
        break
      }
      case 'katana':
        line(-0.21, 12, 0.97 + wave * 0.23, -14, 6)
        line(0.2, -6, 0.24, 18, 5)
        if (t > 0.32) line(0.47, 26 * open, 1, -21, 4)
        break
      case 'flag':
        line(-0.27, 0, 1.18, 0, 6)
        line(0.89, 0, 1.16, 0, 14)
        line(0.89, -6, 0.61, -14 - 25 * wave, 8)
        line(0.61, -14 - 25 * wave, 0.42, -14 + Math.sin(cycle) * 18, 5)
        break
      case 'moon':
        for (let i = -3; i < 3; i++) {
          const a = i * 0.69 + cycle * 0.32 - 0.93,
            b = a + 0.69
          line(
            0.63 + 0.36 * Math.cos(a),
            39 * Math.sin(a),
            0.63 + 0.36 * Math.cos(b),
            39 * Math.sin(b),
            16 - 4 * Math.abs(i + 0.5),
          )
        }
        break
      case 'paw':
        dot(0.56, 8, 19)
        for (let i = -1; i <= 1; i++) {
          dot(0.8 - 0.11 * Math.abs(i), i * 22, 10)
          line(0.8 - 0.11 * Math.abs(i), i * 22, 1.03 - 0.13 * Math.abs(i), i * 25 - 17 * wave, 5)
        }
        break
      case 'ice':
        for (const i of pair) {
          line(0.19, i * 8, 0.61, i * (29 - 16 * wave), 12)
          line(0.61, i * (29 - 16 * wave), 1.01, i * (15 - 23 * wave), 8)
        }
        line(0.45, 0, 0.95, 0, 9)
        break
      case 'mane':
        for (let i = 0; i < 7; i++) {
          const a = cycle * 0.73 + (i * Math.PI * 2) / 7
          line(
            0.65 + 0.15 * Math.cos(a),
            18 * Math.sin(a),
            0.65 + 0.43 * Math.cos(a + 0.5),
            48 * Math.sin(a + 0.5),
            10,
          )
        }
        dot(0.65, 0, 20)
        break
      case 'tusk':
        line(0.11, 8, 0.59, 22, 21)
        line(0.59, 22, 0.98, 8, 15)
        line(0.98, 8, 1.05, -36 * wave, 8)
        line(0.57, 16, 0.76, -12 - 21 * wave, 7)
        break
      case 'reaper':
        line(-0.04, 21, 0.92, -22, 7)
        line(0.9, -25, 1, 11, 16)
        line(1, 11, 0.82, 38, 11)
        line(0.82, 38, 0.48 - 0.21 * t, 40 - 8 * t, 5)
        break
      case 'thunder': {
        const jag = Math.sin(3 * cycle) * 20
        line(0.02, 8, 0.56, -28 + jag, 9)
        line(0.56, -28 + jag, 0.41, 19 + jag, 12)
        line(0.41, 19 + jag, 1.07, -12, 10)
        line(0.68, jag, 0.82, jag + 36, 5)
        break
      }
      case 'rapier':
        line(0.22, -17, 0.28, 17, 6)
        line(0.24, 0, 0.84 + wave * 0.47, 0, 5)
        dot(0.84 + wave * 0.47, 0, 10)
        break
      case 'piston':
        line(0.07, 0, 0.6, 0, 17)
        line(0.57, 0, 0.82, 0, 10)
        line(0.81, -15, 0.81, 15, 18)
        for (let i = -1; i <= 1; i++) dot(0.92, i * 13, 8)
        break
      case 'hex':
        for (let i = 0; i < 5; i++) {
          const a = cycle + i * Math.PI * 0.4,
            b = a + Math.PI * 0.8
          line(0.68 + 0.39 * Math.cos(a), 39 * Math.sin(a), 0.68 + 0.39 * Math.cos(b), 39 * Math.sin(b), 6)
        }
        break
      case 'palm':
        line(0.08, 4, 0.6, 4, 9)
        dot(0.65, 6, 18)
        for (let i = -2; i <= 1; i++)
          line(0.64, i * 12, 0.84 + wave * 0.18 - 0.06 * Math.abs(i), i * (13 + 8 * wave), 7)
        line(0.66, 13, 0.78, 33, 9)
        break
      case 'tongue': {
        const end = 0.67 + 0.63 * wave
        line(0.05, -6, 0.42, 19 * open, 8)
        line(0.42, 19 * open, end, 2, 6)
        dot(end, 2, 15)
        break
      }
      case 'sun':
        dot(0.71, 0, 26)
        for (let i = 0; i < 8; i++) {
          const a = cycle * 0.5 + i * Math.PI * 0.25
          line(0.71 + 0.21 * Math.cos(a), 21 * Math.sin(a), 0.71 + 0.4 * Math.cos(a), 43 * Math.sin(a), 5)
        }
        break
      case 'horn':
        line(0.07, 12, 0.65, 0, 20)
        line(0.52, 0, 1.09, -18, 12)
        line(0.56, 0, 0.68, -36 + 20 * wave, 8)
        break
      case 'arrow':
        line(0.08, 0, 1.14, 0, 5)
        for (const i of pair) {
          line(0.82, i * 20, 1.14, 0, 8)
          line(0.45, 0, 0.29, i * (16 + 13 * wave), 5)
        }
        break
      case 'anchor':
        for (let i = 1; i <= 5; i++) dot(i * 0.13, 12 * Math.sin(i * 0.6 + cycle), 7)
        line(0.67, 0, 1, 0, 9)
        for (const i of pair) {
          line(0.99, 0, 0.91, i * 28, 10)
          line(0.91, i * 28, 0.67, i * 37, 7)
          line(0.67, i * 37, 0.71, i * 21, 5)
        }
        break
      case 'lamp':
        for (let i = 1; i <= 3; i++) {
          const k = Math.cos(cycle - i * 1.32) * 23
          line(i * 0.31, k - 10, i * 0.31, k + 9, 12)
          line(i * 0.31, k + 10, i * 0.31 - 0.09, k + 23, 4)
        }
        break
      case 'stone':
        dot(0.36, 12, 15)
        line(0.58, -8, 0.72, -16 * wave, 24)
        line(0.83, 6, 0.94, 17 * wave, 16)
        dot(0.85, -32, 10)
        break
      case 'fang':
        for (const i of pair) {
          line(0.09, 0, 0.56, i * 28, 8)
          line(0.56, i * 28, 0.84 + wave * 0.13, i * 25, 12)
          line(0.84 + wave * 0.13, i * 25, 0.78, -i * 6, 6)
        }
        break
      case 'thruster':
        line(0.08, 0, 0.69, 0, 23)
        for (const i of pair) line(0.55, 0, 0.86, i * (24 + 12 * Math.sin(cycle)), 8)
        line(0.52, 0, 1.13, 0, 12)
        break
      case 'kite':
        line(0.18, 6, 0.79, -26, 10)
        line(0.79, -26, 1.12, -10, 7)
        line(0.43, -6, 0.94, 24 * wave, 8)
        line(0.38, 3, 0.68, 36, 5)
        break
      case 'staff':
        line(-0.34, 0, 1.03, 0, 9)
        for (let i = 1; i <= 3; i++) line(i * 0.32, -7, i * 0.32, 7, 7)
        line(0.58, -4, 0.74, -37 * wave, 6)
        break
      case 'shark':
        for (const i of pair) {
          const gap = 36 * open + 7
          line(0.07, 0, 0.63, i * gap, 16)
          line(0.63, i * gap, 1.04, i * gap * 0.61, 10)
          for (let j = 0; j < 3; j++)
            line(0.41 + j * 0.21, i * gap * 0.8, 0.5 + j * 0.21, i * (gap * 0.8 - 15), 6)
        }
        break
      case 'gum':
        line(0.11, 0, 0.79, 0, 14 - 7 * wave)
        dot(0.79, 0, 18 + 12 * wave)
        dot(0.95, -18 * wave, 13)
        break
      case 'fan':
        for (let i = -3; i <= 3; i++) {
          const a = i * (0.08 + wave * 0.21)
          line(0.18, 0, 0.18 + 0.83 * Math.cos(a), 79 * Math.sin(a), 7)
          dot(0.18 + 0.83 * Math.cos(a), 79 * Math.sin(a), 11)
        }
        break
      case 'coal':
        line(-0.14, 0, 0.36, 0, 9)
        line(0.35, 0, 0.97, -6, 20)
        line(0.8, 7, 1.11, -19, 8)
        for (let i = 0; i < 3; i++) dot(0.52 + i * 0.2, -22 - (i + 1) * 13 * wave, 7)
        break
      case 'drum':
        for (let j = 0; j < 2; j++) {
          const beat = (t + j * 0.5) % 1
          const x = 0.29 + 0.82 * beat,
            span = 8 + beat * 47
          for (const i of pair) line(x - 0.18, i * span, x, 0, 11 - j * 3)
        }
        break
    }
  }
  const stretch = 0.77 + 0.23 * wave
  switch (move) {
    case 'jab1':
      swing((t - 0.4) * (beats[0] - 3) * 0.24, 0.65 + 0.19 * wave)
      break
    case 'jab2':
      swing(0.37 - t * 0.81, 0.89 * stretch)
      break
    case 'jab3': {
      const finish = spec.discipline.finish
      if (weapon === 'fox') swing(0.17 - 0.38 * t, 1.16 * stretch, 1, y + 8, dx)
      else if (weapon === 'flag') swing(0.08 - 0.92 * t * t, 1.24 * stretch, 1, y + 12)
      else if (weapon === 'hammer') swing(-0.39 + 1.17 * t, 1.18 * stretch, 1, y + 6)
      else if (finish === 'spike') swing(-0.5 + 1.22 * t, 1.18 * stretch)
      else if (finish === 'pull') swing(-0.26 + 0.5 * t, 1.48 - 0.82 * t)
      else if (finish === 'cross') swing(-3.14 * t, 1.12 * stretch)
      else if (finish === 'push' || finish === 'carry') swing(0.06 - 0.26 * t, 0.79 + wave * 0.54)
      else if (finish === 'shock') swing(0.28 * Math.sin(cycle * 2), 1.2 * stretch)
      else if (finish === 'sky' || finish === 'lift') swing(0.29 - t * 1.85, 1.24 * stretch)
      else swing(0.33 - t * 1.09, 1.16 * stretch)
      break
    }
    case 'tilt': {
      const twice = form === 'orbit' || form === 'fist'
      if (twice) {
        sample.beat = t < 0.5 ? 1 : 2
        if (Math.abs(t - 0.5) < 0.09) {
          sample.live = false
          return
        }
      }
      swing(twice ? (t < 0.5 ? 0.24 : -0.23) : 0.19 - 0.39 * t, (form === 'lance' ? 1.47 : 1.05) * stretch)
      break
    }
    case 'power':
      swing(-0.37 + 0.74 * t, stretch * (1.25 + charge * 0.44))
      break
    case 'upTilt':
      swing(-0.04 - 2.81 * t, stretch * 1.04)
      break
    case 'upPower':
      swing(-0.23 - (2.18 + beats[0] * 0.14) * t, (1.15 + 0.4 * charge) * stretch)
      break
    case 'sweep':
      swing(0.07 - 0.19 * t, stretch * 1.12, 1, -17)
      break
    case 'dashAttack': {
      const dash = spec.discipline.dash
      const angle = dash.exitY === 0 ? (dash.exitX < 0 ? -0.85 : 0.56) : Math.sign(dash.exitY) * 1.16
      swing(angle * t, 0.89 + 0.17 * wave)
      break
    }
    case 'backAir':
      swing(0.36 - 0.92 * t, stretch * 1.17, -1)
      break
    case 'forwardAir':
      swing(-0.39 + t * 0.89, stretch * (form === 'jet' ? 1.54 : 1.14))
      break
    case 'upAir':
      swing(-2.95 + 2.74 * t, 1.14 * stretch)
      break
    case 'dive':
      swing(1.32 + 0.38 * t, 0.98 * stretch, 1, y * 0.71)
      break
    case 'downPower': {
      const span = 1.07 + charge * 0.32
      if (ground === 'cross' || ground === 'reverse') {
        const side = (t < 0.5 ? 1 : -1) * (ground === 'reverse' ? -1 : 1)
        swing(-0.16 + 0.25 * Math.sin(2 * cycle), span * (0.92 + wave * 0.16), side, -20)
      } else {
        if (ground === 'late') {
          sample.beat = t < 0.5 ? 1 : 2
          if (Math.abs(t - 0.5) < 0.06) {
            sample.live = false
            return
          }
        }
        for (const i of [-1, 1]) {
          if (ground === 'garden') swing(-1.22, 0.37 + 0.56 * wave, i, -6, i * reach * (0.13 + 0.73 * t))
          if (ground === 'inward') swing(-0.26, span * (1.15 - 0.64 * t), i, -17, i * reach * (1 - t) * 0.15)
          if (ground === 'split') swing(-0.42 * wave, span * stretch, i, -20)
          if (ground === 'late') swing(-0.22, span * (t < 0.5 ? 0.78 : 1.23), i, -16)
          if (ground === 'fault') swing(-0.6 * wave, span * (0.48 + t * 0.51), i, -9, i * reach * 0.66 * t)
        }
      }
      break
    }
    case 'rise': {
      // At the apex the recovery changes from its travel path to the weapon.
      if (t < 0.6) return false
      const phase = (t - 0.6) / 0.4
      const path = spec.style.path
      if (path === 'glide' || path === 'vault') swing(-0.58 + 0.77 * phase, 0.92)
      else if (path === 'spiral' || path === 'swing') swing(-phase * Math.PI * 2, 0.94)
      else if (path === 'float' || path === 'spring') swing(Math.PI * 0.5 + phase * 0.94, 0.8)
      else if (path === 'zigzag' || path === 'mirror') swing(-0.62, 0.99, phase < 0.5 ? -1 : 1)
      else swing(-1.48 - 0.39 * phase, 1.03)
      break
    }
    case 'aerial':
      switch (flight) {
        case 'wheel':
          swing(-cycle, 1)
          swing(Math.PI - cycle, 0.94)
          break
        case 'drop':
          swing(0.04 + t * 1.74, 1.13)
          break
        case 'float':
          swing(0.23 * wave, 1)
          swing(-0.27 * wave, 0.74, -1)
          break
        case 'swoop':
          swing(0.19 + t * 0.79, 1.09)
          break
        case 'orbit':
          swing(-cycle, 1.19)
          break
        case 'reverse':
          swing(-Math.PI * t, 1.17)
          break
        case 'pole':
          swing(0.55 - 2.43 * t, 1.26)
          break
        case 'bound':
          swing(0.35 + t * 0.99, 1.02)
          break
        case 'pierce':
          swing(0.08, 0.92 + wave * 0.32)
          break
        case 'rocket':
          swing(0.07 + 0.23 * wave, 1.1)
          swing(0.09, 0.71, -1)
          break
        case 'brake':
          swing(0.43 - t * 0.59, 1.38)
          break
      }
      break
    default:
      return false
  }
  sample.weapon = weapon
  return true
}
