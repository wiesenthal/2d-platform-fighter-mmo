// A fighter's form defines the pace and consequences of directional strikes.
// The same move catalog drives the fighter menu and the combat readout.
function form(tilt, fair, dive, start, active, step, fall, pose) {
  return { tilt, fair, dive, start, active, step, fall, pose }
}
export const forms = {
  blade: form(
    ['Draw cut', 'Step through a long cut. Contact refreshes your dash.'],
    ['Falling edge', 'Cut down at the end of the swing to spike.'],
    ['Point first', 'Descend behind your blade.'],
    42,
    138,
    714,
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
    if (form === 'lance' || form === 'jet') return part === 1 ? 'strike' : 'reel'
    if (form === 'orbit' || form === 'ribbon') return part === 1 ? 'upper' : 'reverse'
  }
  return fallback
}
