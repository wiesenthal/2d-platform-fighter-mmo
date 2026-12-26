// A fighter's form defines the pace and consequences of directional strikes.
// The same move catalog drives the fighter menu and the combat readout.
function form(tilt, fair, dive, start, active, step, fall, pose) {
  return { tilt, fair, dive, start, active, step, fall, pose }
}
export const forms = {
  blade: form(
    ['Draw Cut', 'Cut across at the waist. Aim up or down during windup.'],
    ['Falling Edge', 'Cut down in front to send a rival outward.'],
    ['Point First', 'Spike a rival directly below with the early thrust.'],
    162,
    115,
    87,
    0,
    ['wind', 'strike', 'low', 'guard'],
  ),
  maul: form(
    ['Breakwater', 'Brace and strike. Aim high or low during the windup.'],
    ['Riptide', 'Sweep a wide arc in front to push rivals away.'],
    ['Crater Drop', 'Pause, then dive. Catch a rival underneath you early to spike.'],
    125,
    193,
    114,
    1450,
    ['low', 'upper', 'strike', 'reel'],
  ),
  talon: form(
    ['Rising heel', 'Launch the target and follow into the air.'],
    ['Flash Knee', 'Catch them early for a sharp launch. Rebound on contact.'],
    ['Heel Brake', 'Extend a skate below you. Rebound off an opponent.'],
    34,
    152,
    501,
    0,
    ['step', 'kick', 'upper', 'air'],
  ),
  orbit: form(
    ['Round trip', 'Reach out, then hit again on the return.'],
    ['Coil pull', 'Sweep a falling arc and pull the target in.'],
    ['Jet Vent', 'Fire straight down. A centered hit lifts your chassis.'],
    66,
    246,
    92,
    0,
    ['guard', 'strike', 'reverse', 'upper'],
  ),
  lance: form(
    ['Leaf Cutter', 'Cut across the ground in front. Catch a jump with the rising edge.'],
    ['Skewer', 'Stab straight ahead. The distant spearhead hits harder than the shaft.'],
    ['Wood Splitter', 'Swing the axe below you. Only its edge spikes an airborne rival.'],
    131,
    118,
    138,
    0,
    ['wind', 'strike', 'run', 'wind'],
  ),
  claw: form(
    ['Thunder Clap', 'Aim high or low before the clap. Brace against one frontal light hit.'],
    ['Twin Boots', 'Extend both legs forward. The first impact is strongest.'],
    ['Heel Drop', 'Tuck, then kick down without diving. Spike with the first hit.'],
    43,
    146,
    827,
    0,
    ['low', 'run', 'strike', 'ready'],
  ),
  fist: form(
    ['One-two', 'A short body blow sets up a second punch.'],
    ['Rising cross', 'Punch up close to launch a rival overhead.'],
    ['Hammer fist', 'Swing two fists down together.'],
    34,
    215,
    508,
    0,
    ['guard', 'strike', 'upper', 'guard'],
  ),
  ribbon: form(
    ['Back toss', 'Snag a rival and fling them behind you.'],
    ['Double Stitch', 'Land both kicks, then tap Attack again for a rising heel.'],
    ['Silk sweep', 'Sweep a trailing loop below you.'],
    69,
    225,
    42,
    0,
    ['step', 'strike', 'reverse', 'low'],
  ),
}

export function setPace(f, move, spec) {
  const form = spec.style.form
  const style = forms[form]
  if (move === 'tilt' && form === 'claw') {
    f.lock = 0.341
    f.vx = f.face * 90
    return [0.149, 0.084]
  }
  if (move === 'tilt') {
    f.lock = (style.start + style.active) / 1000 + 0.084 * spec.mass
    f.vx = f.face * style.step
    return [style.start / 1000, style.active / 1000]
  }
  if (move === 'dive' && style.fall) {
    // A rising hop needs room for the windup before the feet turn downward.
    if (form === 'maul') f.vy = Math.min(-120, f.vy * 0.38)
    else if (f.vy >= -115) f.vy = style.fall
  }
  if (move === 'forwardAir') {
    const speed = { claw: 340, talon: 588 }[form]
    if (speed !== undefined) f.vx = speed * f.face
    const delay = form === 'maul' ? 0.127 : form === 'fist' ? 0.038 : style.start / 1000
    return [delay, 0.177]
  }
  if (move === 'power') {
    const delay = Math.min(0.14, style.start / 1000 + 0.026)
    return [delay, form === 'orbit' || form === 'ribbon' ? 0.215 : 0.155]
  }
}

export function strikingPose(form, move, part, fallback) {
  if (move === 'tilt' || move === 'power') return forms[form].pose[part]
  if (part !== 1 && part !== 2) return fallback
  if (move === 'dashAttack') {
    if (form === 'maul' || form === 'fist') return part === 1 ? 'guard' : 'upper'
    return forms[form].pose[part]
  }
  if (move === 'forwardAir') {
    if (form === 'talon') return part === 1 ? 'kick' : 'air'
    if (form === 'maul') return part === 1 ? 'upper' : 'plunge'
    if (form === 'fist') return part === 1 ? 'strike' : 'upper'
    if (form === 'lance') return part === 1 ? 'strike' : 'reel'
    if (form === 'orbit' || form === 'ribbon') return part === 1 ? 'upper' : 'reverse'
  }
  return fallback
}
