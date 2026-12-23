// World-space capsules form both the weapon silhouette and its entire contact area.
// Build in the weapon's local coordinates, then aim that shape for this input.
export function traceWeapon(sample, spec, y, reach, charge, size) {
  const { move, t, dx, dy } = sample
  if (
    move === 'special' ||
    (move === 'low' && !spec.kit.low.melee && !spec.kit.low.plunge) ||
    (move === 'side' && !spec.kit.side.melee) ||
    move === 'follow'
  )
    return false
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
      case 'frill':
        line(0.12, 7, 0.59, 17 * open, 17)
        line(0.59, 17 * open, 1.02, -18 * wave, 13)
        for (let i = 0; i < 3; i++)
          line(0.48 + i * 0.17, 10 - i * 8, 0.67 + i * 0.17, -15 - (i * 7 + 10) * wave, 7)
        break
      case 'fork':
        line(-0.06, 0, 0.3, 0, 7)
        line(0.24, -24, 0.24, 24, 6)
        line(0.27, 0, 0.92, 0, 18)
        line(0.93, 0, 1.1, 0, 10)
        break
      case 'shell':
        for (const i of pair) {
          line(0.06, i * 5, 0.63, i * (19 + 12 * open), 16)
          line(0.63, i * (19 + 12 * open), 0.95, i * 12, 10)
        }
        dot(0.78, 0, 21)
        break
      case 'silk':
        for (const i of pair) {
          const bow = 12 + wave * 28
          line(0.09, 5, 0.49, bow * i, 6)
          line(0.49, bow * i, 0.82, -9 * i, 8)
          line(0.82, -9 * i, 1.1, (t - 0.5) * i * 67, 5)
        }
        break
      case 'magnet':
        line(0.09, 0, 0.63, 0, 10)
        for (const i of pair) {
          line(0.58, 0, 0.65, i * 24, 9)
          line(0.65, i * 24, 1.01, i * 24, 11)
          dot(0.93, -i * 10 * Math.cos(cycle), 7)
        }
        break
      case 'arrow':
        line(0.08, 0, 1.14, 0, 5)
        for (const i of pair) {
          line(0.82, i * 20, 1.14, 0, 8)
          line(0.45, 0, 0.29, i * (16 + 13 * wave), 5)
        }
        break
      case 'stone':
        line(0.06, 4, 0.71, 0, 17)
        dot(0.36, 12, 15)
        line(0.58, -8, 0.72, -16 * wave, 24)
        line(0.83, 6, 0.94, 17 * wave, 16)
        dot(0.85, -32, 10)
        break
      case 'thruster':
        line(0.08, 0, 0.69, 0, 23)
        for (const i of pair) line(0.55, 0, 0.86, i * (24 + 12 * Math.sin(cycle)), 8)
        line(0.52, 0, 1.13, 0, 12)
        break
    }
  }
  const stretch = 0.77 + 0.23 * wave
  switch (move) {
    case 'low':
      switch (spec.kit.low.pattern) {
        case 'wave':
          swing(0.75, 0.85, 1, -30)
          swing(0.75, 0.85, -1, -30)
          break
        case 'chop':
          swing(-1.15 + 1.39 * Math.min(1, t * 1.5), 1.41, 1, y, dx)
          break
        case 'skid':
          swing(0.04 - 0.24 * t, 1.09, 1, -26, dx)
          break
        case 'rebound':
          swing(0.16 - 1.09 * t, 1.21, 1, -27, dx)
          break
      }
      break
    case 'side':
      switch (spec.kit.side.pattern) {
        case 'rotor': {
          const phase = t * 4 * Math.PI
          sample.beat = t < 0.56 ? 1 : 2
          for (const side of [-1, 1]) {
            const tip = side * (71 + 79 * Math.cos(phase))
            const end = y + side * 43 * Math.sin(phase)
            sample.strokes.push([side * 16, y, tip, end, 20], [tip, end - 20, tip, end + 20, 17])
          }
          break
        }
        case 'cleave':
          swing(0.35 - 1.33 * t, (0.92 + 0.55 * charge) * (0.83 + 0.17 * wave), 1, y + 5, dx)
          break
        case 'throw':
          // The opening reach is the only grab window. The rest is the toss.
          if (t > 0.23) {
            sample.live = false
            return true
          }
          swing(-0.09, 1.05 + t, 1, y, dx)
          break
        case 'vaultKick':
          swing(0.09 - 0.95 * t, 1 + 0.22 * wave, 1, -27 - 12 * t, dx)
          break
        case 'crush':
          swing(-1.24 + 1.57 * Math.min(1, t * 1.91), 1.15, 1, y, dx)
          if (t > 0.55) swing(-0.09, 0.86 * (t - 0.55) * 2.2, 1, -10, reach * 0.82)
          break
      }
      break
    case 'jab1':
      swing((t - 0.4) * (beats[0] - 3) * 0.24, 0.65 + 0.19 * wave)
      break
    case 'jab2':
      swing(0.37 - t * 0.81, 0.89 * stretch)
      break
    case 'jab3': {
      const finish = spec.discipline.finish
      if (weapon === 'fork') swing(0.17 - 0.38 * t, 1.16 * stretch, 1, y + 8, dx)
      else if (weapon === 'arrow') swing(0.08 - 0.92 * t * t, 1.24 * stretch, 1, y + 12)
      else if (weapon === 'stone') swing(-0.39 + 1.17 * t, 1.18 * stretch, 1, y + 6)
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
    case 'power': {
      const span = 1.25 + charge * 0.44
      switch (weapon) {
        case 'fork':
          swing(-1.32 + 1.61 * t, span * stretch)
          break
        case 'frill':
          swing(0.16 - 0.46 * wave, span * (0.57 + 0.56 * wave))
          break
        case 'shell':
          for (const s of [-1, 1]) swing(s * (0.58 - 0.49 * wave), span * stretch)
          break
        case 'silk':
          swing(0.25 - 0.81 * t, span * (0.46 + wave * 0.74))
          break
        case 'arrow':
          swing(-0.12 + 0.17 * t, span * stretch, 1, y, dx + 26 * wave)
          break
        case 'stone':
          swing(-0.93 + 1.31 * t * t, span * stretch)
          break
        case 'magnet':
          swing(0.51 * Math.cos(Math.PI * t), span * stretch)
          break
        case 'thruster':
          swing(0.22 - 0.63 * t, span * stretch, 1, y + 14 - 23 * wave)
          break
      }
      break
    }
    case 'upTilt':
    case 'upAir':
    case 'upPower': {
      const span = move === 'upPower' ? 1.19 + 0.41 * charge : move === 'upAir' ? 1.12 : 1
      const mid = move === 'upAir' ? -0.21 : move === 'upPower' ? -0.12 : 0
      switch (weapon) {
        case 'fork':
          swing(-0.01 - 3.11 * t + mid, span * stretch)
          break
        case 'frill':
          swing(-0.03 - 2.68 * t * t + mid, span * stretch)
          break
        case 'shell':
          for (const s of [-1, 1]) swing(-0.32 - t * 1.44 + mid, span * stretch, s)
          break
        case 'silk':
          swing(-2.97 + 2.94 * t, span * stretch)
          break
        case 'arrow':
          swing(-0.28 - 1.42 * Math.min(1, t * 3) + mid, span * (0.67 + wave * 0.6))
          break
        case 'stone':
          swing(-0.12 - 1.83 * t + mid, span * (0.78 + 0.28 * t))
          break
        case 'magnet':
          swing(-0.21 - 2.76 * t + mid, span * stretch, 1, y + 7 - 19 * wave)
          break
        case 'thruster':
          swing(-0.11 - 2.13 * t + mid, span * stretch, 1, y + 7 - 16 * t, reach * 0.24 * wave)
          break
      }
      break
    }
    case 'sweep': {
      const extend =
        weapon === 'silk'
          ? 1.45 - 0.85 * t
          : weapon === 'frill'
            ? 0.45 + 0.96 * t
            : weapon === 'stone'
              ? 1.14 - 0.45 * t
              : weapon === 'arrow'
                ? 1.3 * stretch
                : 1.12 * stretch
      swing(
        weapon === 'fork' ? 0.13 - 0.52 * t : weapon === 'thruster' ? 0.1 - 0.43 * wave : 0.07 - 0.19 * t,
        extend,
        1,
        -17,
      )
      if (weapon === 'shell') swing(-0.06, 0.83 * stretch, -1, -19)
      break
    }
    case 'dashAttack': {
      const dash = spec.discipline.dash
      const angle = dash.exitY === 0 ? (dash.exitX < 0 ? -0.85 : 0.56) : Math.sign(dash.exitY) * 1.16
      swing(angle * t, 0.89 + 0.17 * wave)
      break
    }
    case 'backAir':
      switch (weapon) {
        case 'frill':
          swing(-0.58 + 1.42 * t, 1.14 * stretch, -1)
          break
        case 'fork':
          swing(0.62 - 1.78 * t, 1.27 * stretch, -1)
          break
        case 'arrow':
          swing(-0.01, 1.42 * stretch, -1)
          break
        case 'silk':
          swing(-0.33 + 0.83 * t, 1.46 - 0.72 * t, -1)
          break
        case 'shell':
          swing(0.06, 1.16 * stretch, -1, y - 23 * wave)
          break
        case 'stone':
          swing(-0.13 + 0.26 * t, 0.88 + 0.36 * wave, -1)
          break
        case 'magnet':
          swing(0.56 - 1.13 * t, stretch * 1.25, -1)
          break
        case 'thruster':
          swing(0.36 - 0.92 * t, stretch * 1.17, -1)
          break
      }
      break
    case 'forwardAir':
      switch (weapon) {
        case 'fork':
          swing(-1.28 + 1.97 * t, 1.14 * stretch)
          break
        case 'arrow':
          swing(-0.02, 1.36 * stretch)
          break
        case 'magnet':
          swing(0.73 * t - 0.47, 1.38 - 0.7 * t)
          break
        case 'silk':
          swing(0.27 - 0.92 * wave, 1.47 - 0.94 * t)
          break
        case 'stone':
          swing(0.48 - 1.32 * t, stretch * 1.04)
          break
        case 'frill':
          swing(0.39 - 0.98 * t, stretch * 1.28)
          break
        case 'shell':
          swing(-0.71 + 1.74 * t * t, stretch * 1.11)
          break
        case 'thruster':
          swing(0.19 - 0.43 * t, stretch * 1.27, 1, y + 17 - 22 * wave)
          break
      }
      break
    case 'dive':
      if (weapon === 'shell' || weapon === 'magnet')
        for (const s of [-1, 1]) swing(0.88 + wave * 0.53, 1.01 * stretch, s, y * 0.55)
      else if (weapon === 'fork' || weapon === 'arrow') swing(1.57, 1.28 * stretch, 1, y * 0.65)
      else if (weapon === 'silk') swing(0.56 + 1.94 * t, stretch, 1, y * 0.74)
      else if (weapon === 'stone') swing(0.84 + 1.2 * t, 1.16 * stretch, 1, y * 0.77)
      else swing(1.32 + 0.38 * t, 0.98 * stretch, 1, y * 0.71)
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
      else if (path === 'swing') swing(-phase * Math.PI * 2, 0.94)
      else if (path === 'float' || path === 'spring') swing(Math.PI * 0.5 + phase * 0.94, 0.8)
      else if (path === 'zigzag') swing(-0.62, 0.99, phase < 0.5 ? -1 : 1)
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
        case 'pendulum':
          swing(-1.27 + 4.63 * t, 0.9)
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
