import { Battle, newProfile } from './battle.mjs'
import { roster, keys } from './public/world.js'
import { forms } from './public/strikes.js'
import { smashes, aerials, groundedFrames } from './public/commands.js'

const throwInputs = { throwForward: keys.right, throwBack: keys.left, throwUp: keys.up, throwDown: keys.down }
export const moves = new Set([
  ...Object.keys(throwInputs),
  'grab',
  'pummel',
  'special',
  'held',
  'follow',
  'side',
  'low',
  'rise',
  'attack',
  'tilt',
  'upTilt',
  'sweep',
  'dashAttack',
  ...smashes,
  ...aerials,
])
export const clips = moves
const cache = new Map()
// Record the same simulation without joining the shared road.
export function preview(kind, move, rival = false) {
  if (!Number.isInteger(kind) || !roster[kind] || !clips.has(move)) return
  const key = kind + '.' + move + (rival ? '.spar' : '')
  if (cache.has(key)) return cache.get(key)
  const aim = throwInputs[move]
  const clinch = move === 'pummel'
  if (aim || clinch) move = 'grab'
  const match = new Battle(298174)
  match.populate = () => {}
  // Isolate the move demonstration from ledges above and below the road.
  match.floor = (x) => [match.map.at(x).path]
  const f = match.add(1, { ...newProfile(''), fighter: kind, position: 0 }, () => {})
  const plunges = move === 'dive' && forms[roster[kind].style.form].fall
  if (aerials.has(move)) {
    f.ground = -1
    f.y -= plunges ? 545 : 290
    f.vy = -103
  }
  if (kind === 2 && move === 'rise') {
    f.ground = -1
    f.y -= 25
  }
  if (rival || aim || clinch) {
    const followRange = {
      shell: 135,
      silk: 98,
      stone: 136,
      magnet: 328,
      thruster: 269,
      frill: 348,
      arrow: 513,
      fork: 335,
    }
    const position =
      {
        grab: 78,
        power: [173, 221, 143, 171, 278, 177, 161, 171][kind],
        dashAttack: kind === 1 ? 201 : kind === 4 ? 210 : 85,
        backAir: kind === 1 ? -146 : kind === 4 ? -248 : -85,
        forwardAir: kind === 1 ? 162 : kind === 4 ? 230 : 85,
        aerial: kind === 1 ? 119 : 85,
        upAir: 24,
        dive: kind === 1 ? 42 : kind === 4 ? 59 : 17,
        rise: kind === 4 ? 64 : 42,
        follow: followRange[roster[kind].discipline.weapon] ?? 268,
        side:
          { rotor: 119, reap: 261, crush: 192, pursuit: 212, return: 230, cleave: 343, vaultKick: 208 }[
            roster[kind].kit.side.pattern
          ] ?? 132,
        low: kind === 1 ? 104 : kind === 4 ? 212 : 100,
        held: [242, 238, 168, 195, 365, 148, 361, 211][kind],
        special: kind === 0 ? 303 : kind === 1 ? 97 : 157,
        tilt: kind === 0 ? 101 : kind === 1 ? 161 : 85,
        attack: 91,
      }[move] ?? 85
    const target = match.add(2, { ...newProfile('Rival'), fighter: kind === 0 ? 1 : 0, position }, () => {})
    target.face = position < 0 ? 1 : -1
    if (kind === 5 && move === 'side') match.input(target, keys.shield)
    if (kind === 4 && move === 'rise') {
      target.ground = -1
      target.y -= 267
    }
    if (aerials.has(move)) {
      target.ground = -1
      target.y =
        f.y +
        (move === 'dive'
          ? plunges
            ? 202
            : kind === 1 || kind === 4
              ? 173
              : 108
          : move === 'upAir'
            ? -99
            : move === 'aerial' && kind === 1
              ? 60
              : 0)
      target.vy = f.vy
    }
  }
  const drawing = move === 'side' && roster[kind].kit.side.hold
  if (drawing || move === 'held') f.mask = keys.special
  if (smashes.has(move)) f.mask = keys.power
  if (move === 'attack') f.mask = keys.attack
  match.start(f, move === 'follow' || move === 'held' ? 'special' : move)
  const sequence = []
  const length =
    move === 'grab'
      ? 56
      : move === 'held'
        ? kind === 1
          ? 102
          : 92
        : move === 'rise'
          ? 64
          : move === 'side'
            ? 64
            : move === 'follow'
              ? 60
              : move === 'attack'
                ? 80
                : smashes.has(move)
                  ? kind === 4
                    ? 102
                    : 84
                  : move === 'low'
                    ? kind === 4
                      ? 94
                      : 67
                    : move === 'special'
                      ? 55
                      : aerials.has(move)
                        ? kind === 2 && move === 'dive'
                          ? 73
                          : 64
                        : 50
  for (let i = 0; i < length; i++) {
    // Let a live opponent trigger the parry instead of staging a free hit.
    if (rival && move === 'low' && roster[kind].kit.low.guard === 'reply' && (i === 3 || i === 4))
      match.input(match.fighters.get(2), i === 3 ? keys.attack : 0)
    if (clinch && i === 10) match.input(f, keys.attack)
    if (clinch && i === 11) match.input(f, keys.right)
    if (move === 'grab' && i === 11 && !clinch)
      f.mask =
        aim || [keys.down, keys.up, keys.left, keys.up, keys.right, keys.left, keys.down, keys.up][kind]
    if (drawing && i === 21) f.mask = 0
    // Show the held grab through a shield and the optional third heel.
    // Both use the same inputs and checks as a player on the road.
    if (rival && kind === 5 && move === 'side') f.mask = i < 18 ? keys.right : 0
    if (rival && kind === 3 && move === 'forwardAir')
      match.input(f, f.attack?.detail?.linked ? keys.attack : 0)
    if (kind === 2 && move === 'rise') match.input(f, i === 9 || i === 17 ? keys.special : 0)
    if (move === 'rise' && roster[kind].style.path === 'jets')
      f.mask = i < 44 ? keys.rise | (i > 12 ? keys.right : 0) : 0
    if (move === 'rise' && roster[kind].style.path === 'float') f.mask = keys.rise
    if (move === 'held' && i === Math.ceil(roster[kind].kit.special.hold * 60) + 1) f.mask = 0
    if (
      (i === 17 && smashes.has(move)) ||
      (move === 'attack' && f.combo === roster[kind].discipline.beats.length)
    )
      f.mask = 0
    if (move === 'follow') {
      if (i === 19) match.input(f, keys.special)
      if (i === 20) match.input(f, 0)
    }
    match.tick()
    const { frames, shots } = match.snapshot()
    const frame = rival ? [frames[0], shots, frames[1]] : [frames[0], shots]
    // Preview-only counter. Hitstop pauses this clock just as it does in play.
    if (aerials.has(move) || groundedFrames[kind][move]) {
      if (!rival) frame.push(null)
      frame.push(Math.round(f.lock * 60), Math.round(f.landing * 60) || 0)
    }
    sequence.push(frame)
    if (move === 'attack' && f.combo === roster[kind].discipline.beats.length && !f.attack && !f.lock) break
  }
  if (cache.size >= 384) cache.delete(cache.keys().next().value)
  cache.set(key, sequence)
  return sequence
}
