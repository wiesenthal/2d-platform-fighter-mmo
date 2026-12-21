import { disciplines, airEntry } from './disciplines.js'
// Movement and the renderer sample the same recovery at 60 Hz. Speed is
// measured in world units/second. The turn frame is relative to takeoff.
const kit = (form, path, vx, vy, turn, name, hint) => ({ form, path, vx, vy, turn, name, hint })
const styles = {
  Kitsu: kit('blade', 'spiral', 635, 988, 16, 'Flame Spiral', 'Weave around a rival with two circling cuts.'),
  Goro: kit('maul', 'uppercut', 0, 1060, 9, 'Skybreaker', 'Punch straight up and launch anyone over you.'),
  Nami: kit(
    'tide',
    'float',
    335,
    1008,
    12,
    'Wellspring',
    'Ride a column of mist. Drift, chill and regain a jump.',
  ),
  Rook: kit(
    'talon',
    'glide',
    925,
    888,
    8,
    'Jetstream',
    'Take off diagonally, then level out to cross a gap.',
  ),
  Pip: kit('briar', 'spring', 275, 795, 12, 'Seedling Step', 'Kick off a second sprout and restore a jump.'),
  Mori: kit('orbit', 'swing', 852, 985, 11, 'Purse Swing', 'Scoop a rival up, swing out and return.'),
  Anko: kit(
    'maul',
    'piston',
    235,
    840,
    9,
    'Forge Lift',
    'Swing the hammer, then fire a second upward burst.',
  ),
  Sable: kit('blade', 'fold', 1220, 837, 7, 'Moon Gate', 'Cut through a rival, then climb straight up.'),
  Raigo: kit(
    'lance',
    'vault',
    690,
    1015,
    8,
    'Standard Vault',
    'Lift a rival on the pole, then vault past them.',
  ),
  Iris: kit(
    'orbit',
    'mirror',
    890,
    973,
    8,
    'Lunar Parallax',
    'Slip backward before crossing over in a cold arc.',
  ),
  Ashpaw: kit('claw', 'spring', 506, 859, 7, 'Coal Skip', 'Bound twice and save one more jump.'),
  Mistfang: kit(
    'claw',
    'swing',
    1090,
    916,
    13,
    'Frost Fang',
    'Lunge out and curl back through chilled prey.',
  ),
  Embermane: kit(
    'claw',
    'spiral',
    1020,
    983,
    20,
    'Cinder Wheel',
    'Rake both sides in a wide rolling ascent.',
  ),
  'Iron Tusk': kit(
    'maul',
    'fold',
    1030,
    792,
    10,
    'Siege Ramp',
    'Drive forward horn first, then heave upward.',
  ),
  'Hollow King': kit(
    'ribbon',
    'mirror',
    1030,
    1065,
    7,
    'Royal Decree',
    'Reel backward, then scoop a rival into your wake.',
  ),
  'Storm Dragon': kit(
    'talon',
    'glide',
    1070,
    920,
    12,
    'Storm Wing',
    'Climb on lightning and glide into the next platform.',
  ),
  Rin: kit('blade', 'vault', 885, 1010, 6, 'Scarlet Arch', 'Catch a rival on a rising blade and sail past.'),
  Bolt: kit('fist', 'piston', 535, 805, 6, 'Second Gear', 'Dash up, brake, then fire a piston uppercut.'),
  Hex: kit('orbit', 'float', -445, 1092, 8, 'Cat’s Cradle', 'Drift away under a halo. Keep a spare jump.'),
  Tao: kit('fist', 'uppercut', 265, 1160, 5, 'Temple Step', 'Step in and drive your palm high overhead.'),
  Skip: kit('blade', 'zigzag', 1140, 938, 6, 'Reed Switch', 'Cut left and right twice on the way up.'),
  Sol: kit('pulse', 'spiral', 445, 1090, 13, 'Sun halo', 'Spin a tight rising sun around both shoulders.'),
  Scarab: kit('lance', 'fold', 901, 840, 12, 'Horn Jack', 'Skim forward, then toss a rival up on your horn.'),
  Yule: kit(
    'lance',
    'mirror',
    1210,
    932,
    12,
    'Ice Notch',
    'Hop backward and snap forward with a freezing point.',
  ),
  Tide: kit('ribbon', 'swing', 890, 934, 15, 'Mast Swing', 'Swing well past the ledge, then hook back.'),
  Luma: kit(
    'pulse',
    'float',
    140,
    1182,
    14,
    'Lamp Drift',
    'Hover at the top of a high jump, then jump again.',
  ),
  Crag: kit(
    'maul',
    'uppercut',
    -135,
    1002,
    11,
    'Bedrock',
    'Lean back and thrust a broad stone cap overhead.',
  ),
  Viper: kit(
    'ribbon',
    'zigzag',
    870,
    1071,
    8,
    'Sidewinder',
    'Weave back and forth and lift anyone in your path.',
  ),
  Nova: kit('jet', 'piston', 990, 835, 12, 'Stage Two', 'Burn forward, then redirect the second booster up.'),
  Kite: kit(
    'talon',
    'vault',
    1105,
    988,
    9,
    'Thermal',
    'Climb almost vertically, then dive into a forward glide.',
  ),
  Oak: kit('briar', 'vault', 499, 1190, 11, 'Canopy', 'Extend a staff straight up and carry a rival over.'),
  Fin: kit(
    'fist',
    'swing',
    972,
    1005,
    8,
    'Rip Current',
    'Hook out briefly, then travel back over the takeoff point.',
  ),
  Mochi: kit('fist', 'spring', -305, 823, 10, 'Gum Bounce', 'Bounce back and forward. Recover one jump.'),
  Veil: kit(
    'ribbon',
    'spiral',
    748,
    1064,
    18,
    'Silk Waltz',
    'Turn through a cold ribbon that hits on either side.',
  ),
  Cinder: kit('blade', 'uppercut', 438, 1077, 12, 'Ash Column', 'Step forward behind a rising armored cut.'),
  Echo: kit('pulse', 'spring', 94, 936, 15, 'Drum step', 'Jump twice on the beat and regain a jump.'),
}
export function withStyle(spec) {
  const style = styles[spec.name]
  const discipline = disciplines[spec.name]
  return { ...spec, style, discipline, air: airEntry(discipline), rise: [style.name, style.hint] }
}

export function fly(f, style) {
  const { path, turn, vx } = style
  const age = Math.round(f.attack.age * 60)
  const speed = f.attack.face * vx
  const phase = age / turn
  switch (path) {
    case 'spiral':
      f.vx = speed * Math.cos(phase * Math.PI * 2)
      break
    case 'uppercut':
      f.vx = speed * Math.max(0, 1 - phase)
      break
    case 'float':
      f.vx = speed * (age < turn ? 0.4 : 1.45)
      if (age === turn) f.vy = -225
      if (age > turn && age < turn + 8) f.vy = Math.min(-110, f.vy)
      break
    case 'glide':
      f.vx = speed * (age < turn ? 0.84 : 1)
      if (age === turn) f.vy = -322
      if (age > turn && age < turn + 9) f.vy = Math.min(f.vy, -210)
      break
    case 'spring':
      f.vx = age < turn ? speed : Math.abs(vx) * f.attack.face * 0.61
      if (age === turn) f.vy = -838
      break
    case 'swing':
      f.vx = speed * Math.cos((phase * Math.PI) / 2)
      break
    case 'piston':
      f.vx = speed * (age < turn ? 1 : 0.09)
      if (age === turn - 3) f.vy = -60
      if (age === turn) f.vy = -1034
      break
    case 'fold':
      f.vx = age < turn ? speed : 0
      if (age === turn) f.vy = -929
      break
    case 'vault':
      f.vx = speed * (age < turn ? 0.13 : 1)
      if (age === turn) f.vy *= 0.69
      break
    case 'mirror':
      f.vx = speed * (age < turn ? -0.73 : 1)
      break
    case 'zigzag':
      f.vx = speed * (Math.floor(phase) % 2 ? -1 : 1)
      break
  }
}
