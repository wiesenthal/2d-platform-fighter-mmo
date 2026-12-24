import { throwRows } from './throws.js'
import { forms } from './strikes.js'
export const outcome = {
  reset: 'Refresh your dodge.',
  sky: 'Throw them high.',
  pull: 'Draw them close.',
  carry: 'Carry them forward.',
  slow: 'Slow their escape.',
  drain: 'Heal on contact.',
  spike: 'Drive them down.',
  cross: 'Throw them behind you.',
  lift: 'Pop them up.',
  chase: 'Pounce after them.',
  push: 'Blast them away.',
  shock: 'Stun them in place.',
  spring: 'Bounce off them.',
}
export const groundPatterns = {
  cross: 'Cut low in front, then hit harder behind you.',
  fault: 'Smash the floor. Two cracks spread outward.',
  inward: 'Pull both sides toward you.',
  rake: 'Rake low in front. The return swipe hits harder behind you.',
  timber: 'Chop low in front, then behind. A charged axe head cracks shields.',
  late: 'A second wave reaches farther.',
  reverse: 'Sweep behind you before turning forward.',
}

const overhead = {
  frill: 'Rise with your frill. The late slam hits in front.',
  fork: 'Cut in one long arc from the ground over your shoulder.',
  shell: 'Brace under a jump. The rising shell hits hardest on the way up.',
  silk: 'Cross both threads. The opening is wider than the finish.',
  arrow: 'Scoop a nearby rival into a rising spiral of thorns.',
  stone: 'Punch straight up. A shorter spike guards your back.',
  magnet: 'Scoop nearby targets into a vertical blast between the clamps.',
  thruster: 'Kick up from the front and finish behind your head.',
}
export function moveRows(f) {
  const form = forms[f.style.form]
  const d = f.discipline
  return {
    Specials: [
      ['B', f.move, f.detail, 'special'],
      ['Hold B', ...f.kit.special.held, 'held'],
      ['B B', d.follow, d.help, 'follow'],
      ['← → B', ...f.side, 'side'],
      ['↑ B', ...f.rise, 'rise'],
      ['↓ B', ...f.low, 'low'],
    ],
    Ground: [
      [
        'J',
        d.combo,
        (d.beats.length === 2 ? 'Hold for two punches. ' : 'Hold for three hits. ') + outcome[d.finish],
        'attack',
      ],
      ['U', 'Grab', 'Press Grab or U at close range. Aim during the grab to throw.', 'grab'],
      ['← → J', ...form.tilt, 'tilt'],
      ['↑ J', ...d.upper, 'upTilt'],
      ['↓ J', ...d.sweep, 'sweep'],
      ['→ → J', d.dash.name, d.dash.hint, 'dashAttack'],
    ],
    Air: [
      ['J', ...f.air, 'aerial'],
      ['Fwd J', ...form.fair, 'forwardAir'],
      ['Back J', ...d.back, 'backAir'],
      ['↑ J', ...d.juggle, 'upAir'],
      ['↓ J', ...form.dive, 'dive'],
    ],
    Smash: [
      ['← → I', ...f.heavy, 'power'],
      ['↑ I', d.up, overhead[d.weapon], 'upPower'],
      ['↓ I', d.low, groundPatterns[d.ground], 'downPower'],
    ],
    Throws: throwRows(d.weapon),
  }
}
