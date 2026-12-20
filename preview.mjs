import { Battle, newProfile } from './battle.mjs'
import { roster, keys } from './public/world.js'
import { smashes, aerials } from './public/commands.js'

const moves = new Set([
  'special',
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
const cache = new Map()
// Record the same simulation without joining the shared road.
export function preview(kind, move) {
  if (!Number.isInteger(kind) || !roster[kind] || !moves.has(move)) return
  const key = kind + '.' + move
  if (cache.has(key)) return cache.get(key)
  const match = new Battle(298174)
  match.populate = () => {}
  // Isolate the move demonstration from ledges above and below the road.
  match.floor = (x) => [match.map.at(x).path]
  const f = match.add(1, { ...newProfile(''), fighter: kind, position: 0 }, () => {})
  if (aerials.has(move)) {
    f.ground = -1
    f.y -= move === 'dive' ? 545 : 220
    f.vy = -103
  }
  if (smashes.has(move)) f.mask = keys.power
  if (move === 'attack') f.mask = keys.attack
  match.start(f, move)
  const sequence = []
  const length =
    move === 'attack'
      ? 80
      : smashes.has(move)
        ? 46
        : move === 'low'
          ? 67
          : move === 'special'
            ? 55
            : move === 'rise'
              ? 40
              : 32
  for (let i = 0; i < length; i++) {
    if ((i === 17 && smashes.has(move)) || (move === 'attack' && f.combo === 3)) f.mask = 0
    match.tick()
    const { frames, shots } = match.snapshot()
    sequence.push([frames[0], shots])
    if (move === 'attack' && f.combo === 3 && !f.attack && !f.lock) break
  }
  if (cache.size >= 64) cache.delete(cache.keys().next().value)
  cache.set(key, sequence)
  return sequence
}
