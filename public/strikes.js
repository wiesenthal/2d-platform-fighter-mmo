// A fighter's form defines the pace, contact shape and consequence of a hit.
// The same move catalog drives the fighter menu and the combat readout.
function form(tilt, fair, dive, start, active, step, dash, fall, pose) {
  return { tilt, fair, dive, start, active, step, dash, fall, pose }
}
export const forms = {
  blade: form(
    ['Draw cut', 'Step through a long cut. Contact refreshes your dash.'],
    ['Falling edge', 'Cut down at the end of the swing to spike.'],
    ['Point first', 'Descend behind your blade.'],
    42,
    138,
    714,
    1170,
    1220,
    ['wind', 'strike', 'low', 'guard'],
  ),
  maul: form(
    ['Bell knocker', 'Swing up slowly to throw a rival overhead.'],
    ['Pile driver', 'Hammer airborne rivals straight down.'],
    ['Crater drop', 'Slam a wide hammerhead below you.'],
    125,
    193,
    114,
    704,
    1450,
    ['low', 'upper', 'strike', 'reel'],
  ),
  tide: form(
    ['Undertow palm', 'Pull a distant target back into jab range.'],
    ['Chill spray', 'Fan out a freezing wave and slow its target.'],
    ['Cold plunge', 'Frost slows an enemy you land on.'],
    67,
    194,
    -170,
    802,
    872,
    ['guard', 'upper', 'reverse', 'air'],
  ),
  talon: form(
    ['Rising heel', 'Launch the target and follow into the air.'],
    ['Perch kick', 'Bounce up and regain a jump on contact.'],
    ['Dive kick', 'Kick down and bounce off your target.'],
    34,
    152,
    501,
    1240,
    1230,
    ['step', 'kick', 'upper', 'air'],
  ),
  briar: form(
    ['Briar fork', 'Catch ankles and slow the escape.'],
    ['Thorn bloom', 'Open a fork of thorns that lifts on hit.'],
    ['Root stamp', 'Catch feet on either side and slow them.'],
    83,
    181,
    179,
    771,
    970,
    ['wind', 'low', 'upper', 'ready'],
  ),
  orbit: form(
    ['Round trip', 'Reach out, then hit again on the return.'],
    ['Moon pull', 'Sweep a falling arc and pull the target in.'],
    ['Waning moon', 'Sweep a crescent under your feet.'],
    66,
    246,
    92,
    707,
    876,
    ['guard', 'strike', 'reverse', 'upper'],
  ),
  lance: form(
    ['Long thrust', 'Strike with the tip for extra launch and damage.'],
    ['Skewer', 'Extend your point straight out. Aim for the tip.'],
    ['Vault spike', 'Land on the point to spring back up.'],
    84,
    155,
    321,
    943,
    1320,
    ['wind', 'strike', 'run', 'wind'],
  ),
  claw: form(
    ['Three talons', 'Rake forward and carry your prey.'],
    ['Pounce', 'Lunge far forward, dragging your rival along.'],
    ['Rending fall', 'Dive diagonally and rake below.'],
    43,
    146,
    827,
    1053,
    1125,
    ['low', 'run', 'strike', 'ready'],
  ),
  fist: form(
    ['One-two', 'A short body blow sets up a second punch.'],
    ['Rising cross', 'Punch up close to launch a rival overhead.'],
    ['Hammer fist', 'Swing two fists down together.'],
    34,
    215,
    508,
    885,
    1215,
    ['guard', 'strike', 'upper', 'guard'],
  ),
  pulse: form(
    ['Echo ring', 'A growing wave pushes opponents away.'],
    ['Air burst', 'Blast a rival forward and yourself back.'],
    ['Bass drop', 'A radial blast kicks you up on contact.'],
    99,
    207,
    0,
    621,
    1050,
    ['upper', 'guard', 'strike', 'wind'],
  ),
  ribbon: form(
    ['Back toss', 'Snag a rival and fling them behind you.'],
    ['Tether', 'Pull the target toward your landing point.'],
    ['Silk sweep', 'Sweep a trailing loop below you.'],
    69,
    225,
    42,
    806,
    947,
    ['step', 'strike', 'reverse', 'low'],
  ),
  jet: form(
    ['Backblast', 'Recoil away as the jet pushes a rival out.'],
    ['Air brake', 'Fire forward and launch yourself backward.'],
    ['Retro burn', 'Fire straight down. Bounce high on hit.'],
    49,
    177,
    -882,
    1382,
    826,
    ['low', 'strike', 'reel', 'air'],
  ),
}

export function setPace(f, move, spec) {
  const form = spec.style.form
  const style = forms[form]
  if (move === 'tilt') {
    f.lock = (style.start + style.active) / 1000 + 0.084 * spec.mass
    f.vx = f.face * style.step
    return [style.start / 1000, style.active / 1000]
  }
  if (move === 'dashAttack') {
    f.vx = f.face * style.dash
    if (form === 'claw' || form === 'talon') {
      f.ground = -1
      f.vy = form === 'claw' ? -260 : -311
    }
  }
  if (move === 'dive') {
    f.vy = style.fall
    if (form === 'claw' || form === 'talon') f.vx = f.face * (form === 'claw' ? 638 : 380)
  }
  if (move === 'forwardAir') {
    const speed = { jet: -1140, pulse: -655, claw: 1070, lance: 725, talon: 588, tide: -232, maul: 0 }[form]
    if (speed !== undefined) f.vx = speed * f.face
    if (form === 'maul') f.vy = Math.min(0, f.vy)
    const delay = form === 'maul' ? 0.127 : form === 'fist' ? 0.038 : style.start / 1000
    return [delay, 0.177]
  }
  if (move === 'power') {
    const delay = Math.min(0.14, style.start / 1000 + 0.026)
    return [delay, form === 'orbit' || form === 'ribbon' ? 0.215 : 0.155]
  }
  if (move === 'aerial') {
    if (form === 'pulse' || form === 'orbit') f.vy = Math.min(f.vy, -75)
    if (form === 'jet') f.vx = 850 * f.face
  }
}

export function strikingPose(form, move, part, fallback) {
  if (move === 'tilt' || move === 'power') return forms[form].pose[part]
  if (part !== 1 && part !== 2) return fallback
  if (move === 'dashAttack' || move === 'jab3') {
    if (form === 'maul' || form === 'fist') return part === 1 ? 'guard' : 'upper'
    return forms[form].pose[part]
  }
  if (move === 'forwardAir' || move === 'aerial') {
    if (form === 'talon') return part === 1 ? 'kick' : 'air'
    if (form === 'maul') return part === 1 ? 'upper' : 'plunge'
    if (form === 'fist') return part === 1 ? 'strike' : 'upper'
    if (form === 'lance' || form === 'jet') return part === 1 ? 'strike' : 'reel'
    if (form === 'orbit' || form === 'ribbon') return part === 1 ? 'upper' : 'reverse'
  }
  return fallback
}

// Replace generic sword sweeps with the actual attack trace for each tool.
// All the points below are relative to the feet, in the attacker's facing.
export function traceStrike(sample, form, y, reach, charge, stroke, arc) {
  const { move, t } = sample
  const swing = Math.sin(t * Math.PI)
  const rear = move === 'backAir'
  const air = move === 'forwardAir' || rear
  const heavy = move === 'power'
  const dash = move === 'dashAttack'
  const third = move === 'jab3'
  const up = move === 'upAir' || move === 'upTilt' || move === 'upPower'
  const plunge = move === 'dive'
  const low = move === 'sweep'
  const radius = reach * (heavy ? 1.18 + charge * 0.38 : move === 'upPower' ? 1.09 + charge * 0.35 : 1)
  const width = heavy ? 22 + charge * 6 : third || dash ? 20 : 16
  const sign = rear ? -1 : 1
  const len = radius * sign
  const end = len * (0.76 + 0.3 * swing)
  const center = low ? -16 : y
  if (up) {
    if (form === 'lance' || form === 'briar' || form === 'fist' || form === 'maul') {
      const top = y - radius * (form === 'lance' ? 1.51 : 1.09) * (0.7 + 0.35 * swing)
      const x = (t - 0.5) * -radius * 0.7
      stroke(move === 'upTilt' ? radius * 0.51 : 14, y + 15, x, top, form === 'lance' ? 15 : width + 4)
      if (form === 'maul') stroke(x - 52, top, x + 52, top, width * 1.4)
      if (form === 'briar') for (const d of [-1, 1]) stroke(x, top + 32, x + d * 69, top - 10, width * 0.83)
      return true
    }
    if (form === 'orbit' || form === 'pulse' || form === 'tide' || form === 'jet') {
      const tip = y - radius * (0.32 + 0.98 * t)
      stroke(-radius * (0.26 + 0.47 * swing), tip, radius * (0.26 + 0.47 * swing), tip, width + 6)
      if (form === 'tide' || form === 'jet') stroke(0, y, 0, tip, width)
      return true
    }
    return false
  }
  if (plunge) {
    const foot = radius * (0.23 + 0.4 * swing)
    if (form === 'maul' || form === 'briar' || form === 'pulse') {
      stroke(0, y, 0, foot * 0.55, width)
      stroke(-radius * 0.55, foot * 0.55, radius * 0.55, foot * 0.55, width + 10)
    } else if (form === 'orbit' || form === 'ribbon') {
      arc(0, y, radius, 0, Math.PI, width, 0.7)
    } else if (form === 'claw' || form === 'talon') {
      stroke(5, y, foot, foot * 0.53, width + 7)
    } else if (form === 'jet' || form === 'tide' || form === 'fist') {
      for (const d of [-1, 1]) stroke(10 * d, y, d * 31, foot, width + 6)
    } else if (form === 'lance') stroke(0, y, 0, foot * 1.57, 15)
    else return false
    return true
  }
  if (move === 'aerial') {
    if (form === 'maul') {
      stroke(-24, y + 6, 24, 15, 29)
      stroke(-radius * 0.56, 9, radius * 0.62, 9, 21)
    } else if (form === 'pulse' || form === 'tide' || form === 'orbit') {
      const r = radius * (0.41 + 0.45 * swing)
      stroke(-r, y + 16, r, y + 16, 22)
      stroke(0, y - r * 0.58, 0, y + r * 0.64, 22)
    } else if (form === 'claw' || form === 'talon' || form === 'jet') {
      stroke(-16, y, Math.abs(end), y + (t - 0.2) * 78, 22)
      stroke(-radius * 0.59, y + 12, 0, y, 18)
    } else if (form === 'briar' || form === 'fist' || form === 'lance') {
      stroke(-end * 0.8, y - 11, end, y + 24, width + 6)
      if (form === 'briar') stroke(0, y, end, y - 40, width)
    } else return false
    return true
  }
  if (!air && !dash && !third && !heavy && !low && move !== 'tilt' && move !== 'jab2') return false
  const angled = air ? 48 : low ? 8 : 30
  const high = center - angled
  const deep = center + angled
  switch (form) {
    case 'blade':
      if (!heavy && move !== 'tilt' && !air) return false
      if (rear) return false
      arc(14, center, len * (heavy ? 1.04 : 1.1), air ? -1.15 : -0.77, air ? 1.12 : 0.39, width, 0.43)
      break
    case 'maul': {
      const angle = low ? 0.13 : air || heavy ? -1.51 + t * 2.12 : 0.39 - t * 1.65
      const x = Math.cos(angle) * len * 0.88
      const z = center + Math.sin(angle) * radius * 0.88
      stroke(8 * sign, center, x, z, 14)
      const dx = -Math.sin(angle) * 25 * sign
      const dy = Math.cos(angle) * 25
      stroke(x - dx, z - dy, x + dx, z + dy, width + 11)
      break
    }
    case 'tide':
      stroke(8 * sign, center, end * 0.87, center, width)
      for (const d of [-1, 1])
        stroke(end * 0.62, center, end, center + d * (low ? 10 : 17 + swing * 32), width * 0.88)
      break
    case 'talon':
      stroke(0, center + 9, end * 1.06, deep - (deep - high) * t, width + 4)
      if (heavy || air) stroke(0, center, end * 0.72, center + 15, width - 2)
      break
    case 'briar':
      stroke(12 * sign, center, end * 0.72, center + 7, width * 0.77)
      for (const d of [-1, 1])
        stroke(end * 0.62, center + 5, end * 1.17, center + d * (low ? 11 : 16 + t * 38), width)
      break
    case 'orbit': {
      const dist = len * (0.5 + 0.83 * swing)
      const h = center - Math.sin(t * 2 * Math.PI) * (low ? 10 : 22)
      stroke(dist - 11 * sign, h, dist + 9 * sign, h, width + 9)
      if (heavy) stroke(-dist * 0.7, center, -dist * 0.7, center + 5, width)
      break
    }
    case 'lance':
      stroke(7 * sign, center + 3, end * 1.59, center - 5, width * 0.68)
      stroke(end * 1.33, center - 4, end * 1.59, center - 5, width)
      break
    case 'claw':
      for (const d of [0, -1, 1])
        stroke(
          8 * sign,
          center + d * 14,
          end * (d ? 0.89 : 1.08),
          center + angled * (t * 2 - 1) + d * 20,
          width * 0.72,
        )
      break
    case 'fist': {
      const double = move === 'tilt'
      const second = t >= 0.5
      const punch = double ? Math.abs(Math.sin(t * Math.PI * 2)) : swing
      if (double && Math.abs(t - 0.5) < 0.07) return true
      stroke(11 * sign, center + 6, len * (0.48 + 0.44 * punch), center + (second ? -13 : 10), width + 7)
      break
    }
    case 'pulse': {
      const x = len * (0.29 + t * 1.13)
      stroke(x, center - 6 - swing * angled, x, center + 6 + swing * angled, width + 5)
      break
    }
    case 'ribbon':
      for (let i = 0; i < 5; i++) {
        const px = (u) => end * u * (1.1 + 0.28 * swing)
        const py = (u) => center + Math.sin((u - t * 1.7) * Math.PI * 1.7) * angled * 0.8 * u
        stroke(px(i / 5), py(i / 5), px((i + 1) / 5), py((i + 1) / 5), width * 0.69)
      }
      break
    case 'jet':
      stroke(10 * sign, center, len * (air ? 1.43 + t * 0.41 : 0.68 + t * 0.94), center, width + 7)
      if (heavy) stroke(end * 0.5, center, end * 1.39, high, width)
      break
    default:
      return false
  }
  return true
}
