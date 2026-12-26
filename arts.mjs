import { travelOnCast } from './public/movement.js'
import { actionFrame, contact, intersects, shotGeometry } from './public/motion.js'
import { keys, limit, step, roster } from './public/world.js'

const tau = Math.PI * 2
const reflectable = new Set(['fan', 'slug', 'seek', 'bounce', 'lance', 'snake', 'needle', 'return'])
const single = new Set(['slug', 'fan', 'seek', 'hook', 'rain', 'ember', 'flare', 'needle'])

// Ownership, movement, hit detection and hit effects stay on the server.
export function castArt(battle, f, attack, art) {
  const { face } = attack
  const { pattern, life, speed } = art
  const x = f.x,
    y = f.y - 46
  const count = art.count ?? { fan: 3, storm: 3, rain: 5, orbit: 2, wave: 2 }[pattern] ?? 1
  travelOnCast(f, attack)
  if (pattern === 'blink') battle.emit('dash', f.id, Math.round(x), Math.round(f.y))
  for (let i = 0; i < count; i++) {
    const offset = i - (count - 1) / 2
    const s = {
      sid: ++battle.serial,
      owner: f.id,
      kind: f.kind,
      type: 'art',
      neutral: attack.move === 'special',
      art,
      face,
      x: x + face * 37,
      y,
      vx: face * speed,
      vy: 0,
      life,
      delay: 0,
      hit: new Set(),
      i,
      offset,
      count,
      radius: 23,
    }
    switch (pattern) {
      case 'quarry':
        s.x = x + face * 125
        s.y = f.y - 63
        break
      case 'forge':
      case 'kiln': {
        s.x = x + face * (88 + i * (art.spacing ?? 0))
        const floor = battle.floor(s.x, f.y)[0]?.[2]
        // An airborne ignition cannot jump to another floor. One contact per
        // opponent across the whole row keeps adjacent vents from stacking.
        s.y = (Math.abs(floor - f.y) < 48 ? floor : f.y) - 6
        if (i) s.hit = battle.shots.at(-1).hit
        s.delay = 0.071 * i
        s.radius = 51
        break
      }
      case 'ember':
      case 'flare':
        s.x = x + face * 43
        s.y = f.y - 77
        s.vy = (art.vy ?? 85) + offset * 204
        s.radius = pattern === 'flare' ? 29 : 21
        break
      case 'needle':
        s.x = x + face * 45
        s.y = f.y - 53 + (art.offset ?? offset * 34)
        s.vy = art.vy ?? -offset * 174
        s.radius = 9
        break
      case 'hook':
        s.radius = 19
        break
      case 'beam':
        // A fixed ray uses its direction in the existing velocity fields,
        // so browser and host construct the same tilted capsule.
        s.radius = art.beam / 2
        s.vx = face * Math.round(1000 * Math.cos(art.angle))
        s.vy = Math.round(1000 * Math.sin(art.angle))
        s.x = x + face * 19 + (s.vx * s.radius) / 1000
        s.y = f.y - 55 + (s.vy * s.radius) / 1000
        break
      case 'blink':
        s.radius = art.beam ? art.beam / 2 : Math.abs(f.x - x) / 2
        s.x = art.beam ? x + face * s.radius : (x + f.x) / 2
        break
      case 'wave':
        // The two fronts meet at the landing point. A direct hit or one
        // wave already struck this rival, so the other cannot stack on top.
        if (art.plunge) s.hit = i ? battle.shots.at(-1).hit : new Set(attack.followUp)
        s.face = i ? 1 : -1
        s.vx = s.face * speed
        s.x = x + 23 * s.face
        break
      case 'bounce':
        if (f.kind === 0) {
          s.x = x + face * 76
          s.y = f.y - 58
        }
        s.vy = -210 - i * 272
        s.ground = f.y
        break
      case 'return':
        s.vy = offset * 211
        break
      case 'seek':
        s.vy = offset * 443
        s.y += offset * 34
        s.delay = 0.083 * i
        break
      case 'snake':
        s.delay = i * (art.count === 5 ? 0.055 : 0.119)
        break
      case 'pulse':
        s.x = x
        s.delay = i * 0.218
        if (count > 1 && !i) s.art = { ...art, effect: 'hold' }
        else if (i) s.art = { ...art, effect: 'push' }
        break
      case 'orbit':
        s.x = x
        s.radius = 19
        break
      case 'well':
        s.x = x + face * (art.offset ?? 120)
        s.radius = art.radius ?? 158
        break
      case 'trap':
        s.x = x + face * ((art.offset ?? 66) + i * (art.spacing ?? 0))
        s.y += 20
        s.delay = art.arm ?? 0.21
        s.radius = 74
        if (f.kind === 6) {
          s.vx = face * 426
          s.ground = f.y
        }
        break
      case 'spout':
        s.x = x + face * (70 + i * (art.spacing ?? 94))
        s.vy = -speed
        s.vx = 0
        s.delay = i * 0.075
        s.y += 22
        s.radius = 43
        break
      case 'storm':
        s.x = x + face * (70 + i * (art.spacing ?? 112))
        s.delay = 0.14 + 0.086 * i
        s.radius = 54
        break
      case 'rain':
        s.x = x + face * (54 + i * (art.spacing ?? 66))
        s.y -= 311
        s.vy = speed
        s.vx = 0
        s.delay = 0.08 + 0.055 * i
        break
      case 'fan':
        s.vy = offset * speed * 0.235
        s.radius = 14
        break
    }
    battle.shots.push(s)
  }
}

function moveArt(battle, f, s) {
  const { pattern, speed, life } = s.art
  const age = life - s.life
  switch (pattern) {
    case 'beam':
      return true
    case 'trap': {
      if (!s.vx) return true
      const target = s.x + step * s.vx
      const floor = battle.floor(target, s.ground)[0]
      if (!floor || Math.abs(floor[2] - s.ground) > 24) {
        s.vx = 0
        return true
      }
      s.y = floor[2] - 28
      s.ground = floor[2]
      s.x = target
      s.vx = age < 0.54 ? s.vx * 0.963 : 0
      return true
    }
    case 'ember':
    case 'flare':
      s.vy += 230 * step
      s.radius = 16 + age * 45
      break
    case 'flarePunch':
    case 'rush':
      if (!f.attack || f.stun) return false
      s.x = f.x + s.face * (pattern === 'flarePunch' ? 83 : 54)
      s.y = f.y - 41
      s.radius = 46
      return true
    case 'pulse':
      if (!s.art.fixed) {
        s.x = f.x
        s.y = f.y - 46
      }
      s.radius = (s.art.radius ?? (s.count === 1 ? 175 : s.i ? 212 : 126)) * Math.min(1, 0.21 + age / life)
      return true
    case 'orbit': {
      const a = age * (s.art.spin ?? 7.3) + (tau * s.i) / s.count
      s.x = f.x + Math.cos(a) * (s.art.ring ?? 110) * s.face
      s.y = f.y - 50 + Math.sin(a) * (s.art.rise ?? 68)
      return true
    }
    case 'seek': {
      let target,
        range = 720
      for (const b of battle.fighters.values()) {
        if (!battle.enemy(f, b) || b.inv || s.hit.has(b.id)) continue
        const d = Math.hypot(b.x - s.x, b.y - 48 - s.y)
        if (d < range) {
          range = d
          target = b
        }
      }
      if (target) {
        const a = Math.atan2(target.y - 48 - s.y, target.x - s.x)
        s.vx += (speed * Math.cos(a) - s.vx) * 0.138
        s.vy += (speed * Math.sin(a) - s.vy) * 0.138
      }
      break
    }
    case 'return':
      if (s.life < life * 0.61) {
        if (!s.returning) {
          s.hit.clear()
          s.returning = true
        }
        const dx = f.x - s.x,
          dy = f.y - 47 - s.y,
          d = Math.hypot(dx, dy)
        if (d < 29) {
          if (s.art.refund && !s.reflected && f.sideCd > 0) f.sideCd = Math.max(0, f.sideCd - s.art.refund)
          return false
        }
        s.vx = (dx / d) * speed * 1.36
        s.vy = (dy / d) * speed * 1.36
      }
      break
    case 'snake':
      s.vy = 566 * Math.cos(age * 15 + s.offset * 2.1)
      break
    case 'bounce':
      s.vy += step * 1610
      break
  }
  s.x += s.vx * step
  s.y += s.vy * step
  if (pattern === 'quake' || pattern === 'wave' || pattern === 'bounce') {
    const floor = battle.floor(s.x, (s.ground ?? s.y) + 23)[0]
    if (floor && pattern === 'bounce') {
      s.ground = floor[2]
      if (s.vy > 0 && s.y + 19 >= s.ground && s.y < s.ground + 64) {
        s.y = s.ground - 19
        s.vy = -(s.art.bounce ?? 455) - s.i * 125
      }
    } else if (floor && Math.abs(s.y + 28 - floor[2]) < 95) s.y = floor[2] - 28
  }
  return true
}
// Each intake follows its muzzle. Only a fighter pulled as far as the barrel
// can be fired. An interrupted attack loses its field without a free hit.
function vacuum(battle, f, s) {
  const a = f.attack,
    face = s.face
  if (!a || a.move !== 'special' || f.stun || a.face !== face) return false
  s.x = f.x + face * 82
  s.y = f.y - 58
  const field = shotGeometry(s)
  let caught,
    distance = 455
  for (const b of battle.fighters.values()) {
    const d = (b.x - f.x) * face
    if (
      d <= 15 ||
      d >= distance ||
      b.inv ||
      b.boss ||
      b.carried ||
      b.guardTime ||
      b.parry ||
      !battle.enemy(f, b)
    )
      continue
    if (!contact(field, s.x, s.y, face, b)) continue
    caught = b
    distance = d
  }
  if (!a.charging || s.life <= 0) {
    if (caught && distance < 156)
      battle.hit(f, caught, 'special', face, 0, true, { ...s.art, effect: f.mask & keys.up ? 'sky' : 'push' })
    return false
  }
  if (caught) {
    caught.ground = -1
    caught.launchTime = 0
    caught.vx = face * limit((100 - distance) * 11, -1040, 240)
    caught.vy = limit((f.y - 20 - caught.y) * 11 - 36, -640, 640)
    caught.stun = Math.max(caught.stun, 0.058)
    caught.attack = null
    caught.dash = caught.lock = 0
  }
  return true
}

export function advanceArt(battle, f, s) {
  if (s.art.pattern === 'intake') return vacuum(battle, f, s)
  const { pattern } = s.art
  if (!moveArt(battle, f, s)) return false
  const strokes = shotGeometry(s)
  let burst = false
  const pulling = pattern === 'well' && s.life > 0.11
  // Reject distant fighters before building a body pose. Allow for the broadest boss and its lean.
  let reach = pulling ? s.radius + 85 : 0
  for (const [x, , end, , width] of strokes)
    reach = Math.max(reach, Math.abs(x) + width + 154, Math.abs(end) + width + 154)
  for (const b of battle.fighters.values()) {
    const dx = b.x - s.x
    if (Math.abs(dx) > reach || b.inv || s.hit.has(b.id) || !battle.enemy(f, b)) continue
    if (pulling) {
      const dy = b.y - 47 - s.y
      if (dx * dx + dy * dy < (s.radius + 47) ** 2 && !b.boss && !b.stun && !b.parry) {
        b.vx = limit(b.vx - dx * 1.7, -572, 572)
        b.slow = Math.max(b.slow, 0.19)
      }
      continue
    }
    const facing = Math.sign(s.vx) || s.face
    const rotor =
      b.kind === 6 &&
      b.attack?.move === 'side' &&
      reflectable.has(pattern) &&
      !s.reflected &&
      actionFrame(b).strokes.some(([x, y, u, v, r]) =>
        strokes.some(([a, d, h, j, w]) =>
          intersects(
            [b.x + b.face * x, b.y + y, b.x + b.face * u, b.y + v, r],
            [s.x + facing * a, s.y + d, s.x + facing * h, s.y + j, w],
          ),
        ),
      )
    if (!rotor && !contact(strokes, s.x, s.y, facing, b)) continue
    if (b.parry || rotor) {
      if (!rotor) battle.parry(f, b, pattern === 'rush')
      else battle.emit('guard', b.id, Math.round(s.x), Math.round(s.y))
      if (!reflectable.has(pattern)) return false
      s.neutral = false
      s.owner = b.id
      s.kind = b.kind
      s.face *= -1
      s.vx *= -1
      s.vy *= -1
      s.hit.clear()
      s.life = s.art.life
      s.reflected = true
      s.returning = false
      return true
    }
    const face = Math.sign(s.vx) || Math.sign(dx) || s.face
    const effect = pattern === 'return' && s.returning ? { ...s.art, damage: 13, effect: 'pull' } : s.art
    battle.hit(f, b, 'special', face, 0, true, effect)
    s.hit.add(b.id)
    if (pattern === 'rush' && s.art.effect === 'spring') {
      f.vx = -face * 310
      f.lock = 0.09
      return false
    }
    if (single.has(pattern) && !s.art.pierce) return false
    if (pattern === 'trap') burst = true
  }
  if (burst || (pattern === 'well' && s.life <= 0.11)) {
    battle.emit('burst', f.id, Math.round(s.x), Math.round(s.y), pattern)
    return false
  }
  return s.life > 0
}

export function impact(effect, f, b, face, force, damage) {
  if (effect === 'drain') f.damage = Math.max(0, f.damage - Math.ceil(damage * 0.4))
  if (effect === 'reset') f.dashCd = f.airDodge = 0
  if (effect === 'spring') {
    f.ground = -1
    f.vy = -698
    f.jumps = Math.max(f.jumps, 1)
  }
  if (b.boss) return
  switch (effect) {
    case 'cross':
      b.vx = -face * (730 + force * 0.55)
      b.vy = -398
      b.stun = 0.36
      break
    case 'shock':
      b.vx = face * 49
      b.vy = -125
      b.stun = 0.46
      break
    case 'hold':
      b.vx = face * 64
      b.vy = -170
      b.stun = 0.27
      break
    case 'tap':
      b.vx *= 0.46
      b.vy *= 0.77
      break
    case 'push':
      b.vx *= 1.36
      break
    case 'lift':
      b.vx *= 0.41
      b.vy = -554 - force * 0.49
      break
    case 'slow':
      b.slow = Math.max(b.slow, 1.41)
      break
    case 'spike':
      b.vy = b.ground < 0 ? 1150 : -690
      b.vx *= 0.44
      break
    case 'pull':
      b.vx = limit((f.x + face * 68 - b.x) / 0.28, -1840, 1840)
      b.vy = -212
      b.stun = 0.325
      if (f.attack?.move === 'attack' && f.combo !== roster[f.kind].discipline.beats.length)
        f.lock = Math.min(0.108, f.lock)
      break
    case 'chase':
      f.vx = face * 1430
      f.vy = -305
      f.ground = -1
      b.vx *= 0.29
      b.stun = 0.33
      break
    case 'carry':
      b.vx = face * 554
      b.vy = -451
      break
    case 'sky':
      b.vx = face * 310
      b.vy = -930
      break
  }
}
