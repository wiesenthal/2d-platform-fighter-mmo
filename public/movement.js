import {
  command,
  attackDirection,
  vertical,
  directions,
  flickMs,
  buttons,
  horizontal,
  smashes,
  aerials,
  groundedFrames,
  totalFrames,
  airFrames,
  landingFrames,
  cooldown,
  cooldownKey,
} from './commands.js'
import { actionFrame } from './motion.js'
import { canopyPin } from './redwood.js'
import { fly } from './styles.js'
import { forms, setPace } from './strikes.js'
import {
  roster,
  keys,
  limit,
  step as dt,
  inputMask,
  tetherLength,
  tetherSeconds,
  catchDistance,
  dashTime,
  riseTime,
  ladderAt,
} from './world.js'
function approach(x, target, speed) {
  return x + limit(target - x, -speed, speed)
}
export const timers = [
  'inv',
  'stun',
  'freeze',
  'slow',
  'lock',
  'dash',
  'dashCd',
  'specialCd',
  'breathHeat',
  'sideCd',
  'lowCd',
  'flickTime',
  'sprintTime',
  'riseCd',
  'comboCd',
  'warning',
  'think',
  'drop',
  'jumpGrace',
  'wind',
  'calm',
  'followTime',
  'launchTime',
  'parry',
  'guardTime',
  'landing',
  'climbCd',
  'climbPause',
  'hopWindow',
  'reverseWindow',
  'evadeLanding',
]
const r = Math.round

// On the final frozen tick the perpendicular component of the stick bends
// a launch. Rotate velocity once, preserving the force of the incoming hit.
function steerLaunch(f) {
  const x = horizontal(f.mask),
    y = vertical(f.mask)
  if (!x && !y) return
  const { vx, vy } = f
  const length = Math.hypot(x, y) * Math.hypot(vx, vy)
  if (!length) return
  const angle = (0.218 * (vx * y - vy * x)) / length
  const c = Math.cos(angle),
    s = Math.sin(angle)
  f.vx = vx * c - vy * s
  f.vy = vx * s + vy * c
}

// The thrower moves on the same tick as the cast, including a retreat.
export function travelOnCast(f, attack) {
  const { face, move } = attack
  if (move === 'follow') return secondStep(f, attack)
  if ((move === 'special' || move === 'channel') && roster[f.kind].kit.special.coolTime) {
    f.breathHeat = Math.min(roster[f.kind].kit.special.coolTime, (f.breathHeat || 0) + 0.55)
  }
  const art = roster[f.kind].kit?.[move]
  if (!art) return
  const ready = move === 'special' && attack.charge >= 0.99
  if (ready && art.pattern === 'needle') {
    f.vx = -470 * face
    f.vy = -346
    f.ground = -1
  }
  if (art.retreat && !attack.reacted) {
    f.ground = -1
    f.vx = -face * art.retreat
    f.vy = -390
  }
  if (art.armor) f.inv = art.armor
  if (art.pattern === 'rush') {
    attack.duration = art.life
    f.lock = art.life + 0.075
    f.vx = face * (ready ? 1900 : art.speed)
    if (ready) f.inv = 0.132
    f.vy = -(art.hop || 0)
    if (art.hop) f.ground = -1
  }
}

// Shared with local prediction. Projectile destinations are authoritative on the server.
function secondStep(f, a) {
  const forward = a.face
  const launch = (vx, vy) => {
    f.vx = forward * vx
    f.vy = vy
    if (vy) f.ground = -1
  }
  switch (roster[f.kind].discipline.weapon) {
    case 'frill':
      launch(-264, 0)
      break
    case 'fork':
      launch(658, 0)
      break
    case 'shell':
      launch(-140, -556)
      break
    case 'silk':
      launch(283, -648)
      break
    case 'arrow':
      launch(-448, -192)
      break
    case 'stone':
      launch(0, 0)
      break
    case 'magnet':
      launch(-725, -336)
      break
    case 'thruster':
      launch(-1320, -204)
      f.face = -forward
      break
  }
}

export function stateOf(f) {
  if (f.climbing && !f.stun && !f.dead) return 'climb'
  return f.dead
    ? 'dead'
    : f.stun
      ? 'hurt'
      : f.dash
        ? 'dash'
        : f.landing
          ? 'ready'
          : f.warning
            ? 'ready'
            : f.parry
              ? 'parry'
              : f.guardTime
                ? 'guard'
                : f.attack?.charging
                  ? 'charge'
                  : f.attack
                    ? f.attack.fired
                      ? f.attack.move
                      : 'ready'
                    : f.ground < 0
                      ? 'air'
                      : Math.abs(f.vx) > 68
                        ? 'run'
                        : f.mask & keys.down
                          ? 'ready'
                          : 'idle'
}

function cutJump(f, spec) {
  // Subtract the rise already spent before the release. A one-frame tap
  // and a four-frame tap should land on approximately the same beat.
  const elapsed = 5 * dt - f.hopWindow
  const shortSpeed = spec.jump * spec.motion.hop
  const rise = elapsed * (spec.jump - 950 * elapsed)
  f.vy = Math.max(f.vy, -Math.sqrt(Math.max(0, shortSpeed * shortSpeed - 3800 * rise)))
  f.hopWindow = 0
}

// Shared 60 Hz input and motion rules. Only Battle resolves contacts, damage and world changes.
export class Movement {
  climb(f, mask, dir) {
    const vertical = Number(!!(mask & keys.down)) - Number(!!(mask & keys.up))
    // Wait long enough to distinguish holding a direction from a combat chord.
    if (!f.climbing && (!vertical || f.climbCd || Math.max(f.upTime, f.downTime) < 0.14)) return false
    const rail = ladderAt(this.map.at(f.x), f.x, f.y, vertical)
    if (!rail || dir || f.stun || f.lock || f.attack || (f.queue | mask) & buttons) {
      if (f.climbing) {
        f.climbing = false
        f.climbCd = 0.23
        f.vy = 0
        f.jumps = 2
        f.airDodge = f.hopWindow = f.evadeLanding = 0
        f.frillUsed = 0
        const ledge = this.floor(f.x, f.y)[0]
        if (ledge && Math.abs(ledge[2] - f.y) < 33) {
          f.y = ledge[2]
          f.path = ledge
          f.ground = ledge[3]
        }
      }
      return false
    }
    f.climbing = true
    f.ground = -1
    f.jumpGrace = f.drop = f.vx = 0
    f.x = approach(f.x, rail.x, 480 * dt)
    f.vy = f.climbPause ? 0 : vertical * (vertical === 1 ? 390 : 350)
    const old = f.y
    f.y = limit(f.y + f.vy * dt, rail.top, rail.bottom)
    const road = this.map.at(f.x).y
    if ((old - road) * (f.y - road) <= 0 && old !== road) {
      f.y = road
      f.climbPause = 0.23
    }
    if (!vertical || f.y === rail.top || f.y === rail.bottom) {
      const ledge = this.floor(f.x, f.y)[0]
      if (ledge && Math.abs(ledge[2] - f.y) < 53) {
        f.path = ledge
        f.ground = ledge[3]
        f.y = ledge[2]
        f.climbing = false
        f.vy = f.riseCd = f.airDodge = f.hopWindow = f.evadeLanding = 0
        f.jumps = 2
      }
    }
    this.saveFooting(f)
    return true
  }
  saveFooting(f) {
    if (f.bot || f.ground < 0 || f.stun || f.x < f.path[0] + 22 || f.x > f.path[1] - 22) return
    if (f.ground === 0) f.safe = f.x
    const pos = r(f.x)
    if (f.profile && (f.profile.position !== pos || f.profile.elevation !== f.path[2])) {
      f.profile.position = pos
      f.profile.elevation = f.path[2]
      f.moved?.()
    }
  }
  floor(x, y) {
    const section = this.map.at(x)
    const options = section.platforms.filter(([a, b]) => x >= a && x <= b)
    for (const obj of this.buildings)
      if (obj.type === 'lookout' && Math.abs(obj.x - x) < 128)
        options.push([obj.x - 128, obj.x + 128, obj.y - 165, 1])
    return options.sort((a, b) => Math.abs(a[2] - y) - Math.abs(b[2] - y))
  }
  input(f, mask, flick) {
    if (!Number.isInteger(mask) || mask < 0 || mask > inputMask || f.dead) return
    const edge = mask & ~f.mask
    // Preserve the exact chord even when key releases arrive before the next tick.
    if (edge & buttons) f.queuedInput = attackDirection(mask)
    if (edge & directions) {
      f.flickDir = edge & directions
      f.flickTime = mask & keys.soft ? 0 : flickMs / 1000
      const dir = horizontal(edge)
      if (dir) {
        if (dir === f.lastDirection && this.time - f.lastDirAt < 0.24) f.sprintTime = 0.42
        f.lastDirection = dir
        f.lastDirAt = this.time
      }
    }
    if (edge & keys.attack && mask & directions && typeof flick === 'boolean') {
      f.flickTime = flick && !(mask & keys.soft) ? flickMs / 1000 : 0
      f.flickDir = mask & directions
    }
    if (
      !(mask & keys.attack) ||
      mask & (directions | keys.shield | keys.grab | keys.jump | keys.special | keys.power)
    )
      f.jabHeld = 0
    f.pressed |= edge
    f.mask = mask
  }
  start(f, move, heldBy = keys.power, aim = f.mask) {
    const kind = roster[f.kind]
    const heavy = kind.mass > 1.17
    const { beats, flight, ground: pattern } = kind.discipline
    if (move === 'special' && !f.bot && f.followTime > 0) move = 'follow'
    const ground = f.ground >= 0
    let detail
    let delay = 0.05,
      duration = 0.13
    if (move === 'dash') {
      if (f.dashCd) return false
      if (!ground && !f.bot) {
        if (f.airDodge) return false
        const dx = horizontal(aim),
          dy = vertical(aim)
        const length = Math.hypot(dx, dy)
        f.airDodge = 1
        f.attack = null
        f.hopWindow = 0
        f.dashCd = dashTime
        f.inv = (length ? 10 : 14) * dt
        f.dash = 9 * dt
        f.lock = f.evadeLanding = (length ? 31 : 20) * dt
        f.vx = length ? (dx * kind.motion.dodge) / length : 0
        f.vy = length ? (dy * kind.motion.dodge) / length : 0
        this.emit('dash', f.id, r(f.x), r(f.y))
        return true
      }
      f.dash = f.lock = 0.138
      f.inv = 0.165
      f.dashCd = dashTime
      f.vy = 0
      f.vx = 1100 * f.face
      this.emit('dash', f.id, r(f.x), r(f.y))
      return true
    }
    if (move === 'grab') {
      if (!ground) return false
      delay = (3 + beats[0]) / 60
      duration = 0.371
      f.lock = delay + duration + 0.085
      f.vx = 0
      f.guardTime = f.parry = 0
    }
    if (move === 'shield') {
      if (!ground || f.dashCd > 0) return false
      f.attack = null
      f.shieldHeld = 1
      f.guardTime = 1.45
      f.lock = 0.062
      f.vx *= 0.2
      f.inv = 0
      this.emit('guard', f.id, r(f.x), r(f.y - 51))
      return true
    }
    if (move === 'parry') {
      if (f.dashCd) return false
      f.dashCd = dashTime
      f.shieldHeld = 0
      f.parry = 0.205
      f.guardTime = ground ? 0.77 : 0
      f.lock = 0.32
      f.vx *= 0.2
      f.inv = 0
      this.emit('guard', f.id, r(f.x), r(f.y - 51))
      return true
    }
    if (smashes.has(move)) {
      f.lock = 1.1
      delay = 0.08
      duration = 0.155
    }
    if (move === 'downPower') {
      duration = pattern === 'late' ? 0.32 : pattern === 'inward' ? 0.28 : 0.233
      delay = (2 + beats[0]) * 0.016
    }
    if (move === 'upPower') {
      duration = 0.12 + 0.02 * beats[1]
      delay = 0.016 * beats.at(-1)
    }
    if (move === 'tilt') {
      f.lock = 0.274 * kind.mass
      delay = 0.05
      duration = 0.128
      f.vx = f.face * 339
    }
    if (move === 'upTilt') {
      f.lock = 0.308 * kind.mass
      delay = 0.016 * (1 + beats[0])
      duration = 0.158
      f.vx *= 0.3
    }
    if (move === 'dashAttack') {
      f.lock = 0.412
      delay = 0.052
      duration = 0.207
      const rush = kind.discipline.dash
      f.vx = f.face * rush.vx
      f.vy = rush.vy
      if (f.vy < 0) f.ground = -1
      f.sprintTime = 0
    }
    if (move === 'upAir' || move === 'backAir' || move === 'forwardAir') {
      const forward = move === 'forwardAir'
      f.lock = (forward ? 0.34 : 0.275) * kind.mass
      duration = forward ? 0.177 : 0.145
      delay = 0.016 * (move === 'backAir' ? beats[0] : beats[1] + 1)
      if (forward && !['blade', 'maul', 'lance'].includes(kind.style.form)) f.vx += f.face * 160
      if (move === 'upAir' && !['blade', 'lance'].includes(kind.style.form)) {
        f.vy = Math.min(f.vy, 45)
        if (kind.discipline.weapon === 'frill' && !f.frillUsed) {
          f.vy = Math.min(f.vy, -396)
          f.frillUsed = 1
        }
      }
    }
    if (move === 'aerial') {
      delay = 0.016 * beats[0]
      duration = flight === 'orbit' ? 0.355 : flight === 'wheel' ? 0.26 : 0.135 + beats[1] * 0.019
      f.lock = delay + duration + 0.05
      const lift = f.vy
      switch (flight) {
        case 'float':
          f.vy = -35
          break
        case 'drop':
          f.vx = f.face * 281
          break
        case 'bound':
          f.vx = f.face * 320
          f.vy = -373
          break
        case 'pierce':
          f.vx = f.face * 1164
          f.vy = -70
          break
        case 'orbit':
          f.vy = Math.min(f.vy, -258)
          break
        case 'brake':
          f.vx = -367 * f.face
          f.vy = -90
          break
        case 'reverse':
          f.vx = -338 * f.face
          f.vy = -186
          break
        case 'belly':
          f.vx += f.face * 88
          break
      }
      if (lift < -115) f.vy = Math.min(f.vy, lift)
    }
    if (move === 'sweep') {
      f.lock = 0.34
      duration = 0.145
      // A low cut plants the leading foot. Only the skater slides through the target.
      f.vx = f.face * [91, 53, 136, -54, 69, 142, 14, 783][f.kind]
    }
    if (move === 'low' || move === 'side') {
      const timer = cooldownKey[move]
      if (f[timer]) return false
      f[timer] = cooldown(kind, move)
      f.lock = heavy ? 0.395 : 0.26
      delay = heavy ? 0.135 : 0.058
      const art = kind.kit[move]
      if (art.guard) {
        delay = art.windup
        f.lock = delay + 0.225
        f.vx = 0
        this.emit('guard', f.id, r(f.x), r(f.y - 47))
      }
      if (art.plunge) {
        delay = ground ? 0.066 : 0.183
        duration = 2.4
        f.lock = 2.7
        f.hopWindow = f.jumpGrace = 0
        f.vy = ground ? -653 : -183
        f.ground = -1
      }
      if (art.pattern === 'stomp') {
        f.vx *= 0.15
        if (!ground) f.vy = -91
      }
      if (art.melee) {
        delay = art.windup
        duration = art.life
        f.lock = delay + duration + art.recovery
        if (art.hold) heldBy = keys.special
        if (art.pattern === 'crush' || art.pattern === 'chop') f.vx = 0
        if (art.pattern === 'pursuit' && !ground) detail = { airRun: true }
        if (art.pattern === 'rebound') {
          f.vx = -f.face * 745
          f.ground = -1
          f.vy = -232
        }
      }
    }
    if (move === 'attack') {
      f.combo = f.comboCd ? (f.combo % beats.length) + 1 : 1
      f.comboCd = 0.65
      const beat = beats[f.combo - 1]
      delay = Math.floor((1000 * beat) / 60) / 1000
      duration = (f.combo === beats.length ? 9 : 5 + beat * 0.5) / 60
      f.lock = f.combo === beats.length ? 0.32 + 0.024 * beat : (8 + beat * 1.26) / 60
      if (!f.bot && ground) {
        const step = [0, 265, 474, 616][f.combo]
        f.vx = f.face * step * (1.35 - kind.reach / 355)
      }
    }
    if (move === 'follow') {
      if (!f.followTime || f.bot) return false
      f.followTime = 0
      f.specialCd = Math.max(f.specialCd, cooldown(kind, 'special'))
      f.lock = 0.31
      duration = 0.19
      delay = 0.032
    }
    if (move === 'special') {
      if (f.specialCd) return false
      if (!ground && !f.bot) f.reverseWindow = 5 * dt
      f.specialCd = f.bot ? kind.cooldown : cooldown(kind, 'special')
      f.lock = heavy ? 0.335 : 0.3
      heldBy = keys.special
      delay = kind.discipline.beats[0] * 0.016 + 0.031
      duration = 0.132
    }
    if (move === 'rise') {
      if (f.riseCd) return false
      f.hopWindow = 0
      f.riseCd = riseTime
      f.vy = -kind.style.vy
      f.vx = f.face * kind.style.vx
      if (kind.style.path === 'jets') f.jumps = 0
      if (kind.style.path === 'vault') {
        const pin = canopyPin(this, f, horizontal(aim))
        if (pin) {
          detail = { pin }
          f.vy = -Math.sqrt(3800 * (f.y - pin[1] + 64))
        }
        f.jumpGrace = 0
      }
      if (!ground || kind.style.path !== 'piston') {
        f.ground = -1
        f.jumps = Math.min(1, f.jumps)
      }
      duration = Math.max(0.27, Math.round(((kind.style.turn + 6) * 1000) / 60) / 1000)
      f.lock = duration + 0.09
      delay = 0
      if (kind.style.path === 'vault') {
        duration = detail?.pin ? 0.348 : 0.255
        f.lock = duration + 0.272
      }
      if (kind.style.path === 'piston') {
        f.jumpGrace = 0
        if (ground) {
          f.vy = 0
          f.vx = 0
          delay = 0.05
          duration = 0.384
          f.lock = 0.68
        } else {
          f.jumps = 0
          f.vx *= 0.25
          delay = 0.066
          duration = 0.551
          f.lock = 0.86
        }
      }
      if (kind.style.path === 'swing') {
        delay = 0.05
        duration = 2.5 // Upper bound for a descent into a ravine. The landing cuts this short.
        f.lock = duration + 0.36
        f.jumps = f.jumpGrace = 0
      }
    }
    const pace = setPace(f, move, kind)
    if (pace) [delay, duration] = pace
    if (!smashes.has(move) && pace) f.lock = Math.max(f.lock, delay + duration + 0.04)
    const timing = airFrames[f.kind][move] ?? groundedFrames[f.kind][move]
    if (!f.bot && timing) {
      const [wind, active] = timing
      // Use the same millisecond bounds as the wire format. An active
      // span includes its first and last frame.
      delay = Math.floor((wind * 1000) / 60) / 1000
      duration = (Math.ceil(((wind + active - 1) * 1000) / 60) - Math.floor((wind * 1000) / 60)) / 1000
      if (!smashes.has(move)) f.lock = totalFrames(timing) / 60
    }
    if (!f.bot && kind.discipline.weapon === 'silk' && (move === 'rise' || (move === 'side' && !ground))) {
      f.silkDebt = Math.min(3, (f.silkDebt || 0) + 1)
    }
    f.jabHeld = move === 'attack' && f.combo < beats.length && !!(f.mask & keys.attack)
    f.attack = {
      move,
      fromAir: !ground,
      detail,
      charge: ground && kind.kit[move]?.plunge ? 1 : 0,
      charging: smashes.has(move) || !!(kind.kit[move]?.hold && !f.bot && f.mask & keys.special),
      heldBy,
      combo: f.combo,
      age: 0,
      delay,
      duration,
      hit: new Set(),
      fired: false,
      face: f.face,
    }
    if (!f.bot) f.inv = 0
    return true
  }

  act(f) {
    const atk = f.attack
    if (!atk) return
    const spec = roster[f.kind]
    if (atk.detail?.stopped) {
      atk.age += dt
      if (Math.round(atk.age * 60) > atk.detail.stopped + 4) f.attack = null
      return
    }
    if (atk.detail?.catchAt) {
      atk.age += dt
      if (Math.round(atk.age * 60) >= atk.detail.catchAt + 6) f.attack = null
      return
    }
    if (atk.detail?.land) {
      atk.age += dt
      if (atk.age >= 4 * dt) f.attack = null
      else this.melee(f, atk, actionFrame(f, atk))
      return
    }
    if (
      !f.bot &&
      !atk.fired &&
      atk.move === 'tilt' &&
      ['frill', 'fork', 'shell'].includes(spec.discipline.weapon)
    ) {
      const angle = vertical(f.mask)
      if (angle && angle !== atk.detail?.angle) atk.detail = { angle }
    }
    if (atk.move === 'side' && atk.fromAir && !atk.fired && spec.kit.side.pattern === 'reap') {
      const angle = vertical(f.mask)
      if (angle && angle !== atk.detail?.angle) atk.detail = { angle }
    }
    if (atk.charging) {
      if (
        ((spec.style.form === 'lance' && (atk.move === 'special' || atk.move === 'power')) ||
          (spec.style.form === 'orbit' && atk.move === 'special')) &&
        f.mask & atk.heldBy
      ) {
        const angle = vertical(f.mask)
        if (angle !== (atk.detail?.angle || 0)) atk.detail = angle ? { angle } : undefined
      }
      const draw = roster[f.kind].kit[atk.move]
      const neutral = atk.move === 'special'
      const before = atk.charge
      if (!neutral || f.mask & keys.special) atk.charge = Math.min(1, atk.charge + dt / (draw?.hold || 0.87))
      if (
        neutral &&
        spec.discipline.weapon === 'frill' &&
        before < 0.23 &&
        atk.charge >= 0.23 &&
        atk.primed
      ) {
        this.cast(f, { ...atk, move: 'intake' })
      }
      // Count the firing beats against charge, since the windup frame is
      // held fixed and can be replayed after a network correction.
      if (neutral && atk.primed && atk.charge < 1) {
        const pulses = draw.pattern === 'ember' ? 9 : draw.pattern === 'needle' ? 6 : 0
        if (Math.floor(atk.charge * pulses) > Math.floor(before * pulses))
          this.cast(f, { ...atk, move: 'channel', beat: Math.floor(atk.charge * pulses) })
      }
      if (draw?.hold) f.lock = atk.delay + atk.duration + (draw.recovery ?? 0.154)
      if (neutral && atk.charge > 0.55 && draw.pattern === 'orbit') f.inv = dt * 2
      if (atk.charge < 1 && f.mask & (atk.heldBy ?? keys.power)) {
        if (neutral) {
          if (draw.sustain && !atk.primed && atk.age + dt >= atk.delay - 1e-7) {
            atk.primed = true
            this.emit('swing', f.id, atk.move, r(f.x), r(f.y), atk.face, 0)
            this.cast(f, { ...atk, charge: 0, primed: false })
          }
          atk.age = Math.min(Math.max(0, atk.delay - dt), atk.age + dt)
        }
        return
      }
      if (neutral) {
        f.lock = atk.primed ? 0.054 : atk.duration + 0.082
        if (atk.charge < 0.11) atk.charge = 0
      }
      if (neutral && atk.charge >= 0.6 && ['stone', 'thruster'].includes(spec.discipline.weapon)) {
        f.face = atk.face = horizontal(f.mask) || atk.face
      }
      atk.charging = false
      if (draw?.pattern === 'lance') {
        f.lock = Math.max(f.lock, atk.delay - atk.age + (atk.charge >= 0.99 ? 0.437 : 0.224))
      }
      if (draw?.pattern === 'forge') {
        // Give the release a visible windup, even after a long hold.
        atk.age = 0
        f.lock = atk.delay + atk.duration + 0.21
      }
      if (smashes.has(atk.move) && !f.bot) f.lock = totalFrames(groundedFrames[f.kind][atk.move]) / 60
      else if (!draw?.hold) f.lock = Math.max(0.31 + atk.charge * 0.12, atk.delay + atk.duration + 0.05)
      f.vx =
        atk.move === 'power' && !['blade', 'lance'].includes(spec.style.form)
          ? atk.face * (360 + atk.charge * 460)
          : 0
    }
    if (atk.move === 'side' && spec.kit.side.pattern === 'cleave' && !atk.age) {
      // Charge buys travel time. The cutting edge always has the same length.
      atk.duration = (6 + Math.round(12 * atk.charge)) * dt
      f.lock = atk.delay + atk.duration + spec.kit.side.recovery
    }
    atk.age += dt
    if (atk.grip === 'pin') {
      atk.gripFrame++
      if (!atk.grabbed && ((atk.gripFrame >= 13 && f.ground >= 0) || atk.gripFrame > 110)) {
        f.lock = 0.35
        f.attack = null
      }
      return
    }
    if (atk.grip === 'vault') {
      atk.gripFrame++
      if (f.ground >= 0 || atk.gripFrame > 140) {
        f.vx = 0
        f.lock = 0.316
        // The authoritative simulation resolves the passenger after movement.
        if (!atk.grabbed) f.attack = null
      }
      return
    }
    if (atk.move === 'rise' && spec.style.path === 'jets') {
      // Thrust lasts at least a short tap. The release remains committed to the landing.
      if (atk.age > 0.22 && f.mask & keys.down) {
        f.vy = 526
        f.attack = null
        f.lock = 13 * dt
        return
      }
      const on = atk.age < 0.8 && f.mask & (keys.special | keys.rise)
      if (on && atk.age > 0.21) {
        atk.duration = atk.age + 0.086
        f.lock = 0.26
      }
    }
    if (
      atk.move === 'rise' &&
      roster[f.kind].style.path === 'float' &&
      !f.bot &&
      f.mask & (keys.rise | keys.special) &&
      atk.age > 0.21 &&
      atk.age < 0.84
    ) {
      atk.duration = Math.max(atk.duration, atk.age + 0.126)
      f.lock = Math.max(f.lock, 0.213)
      f.vy = -489
      atk.charge = 1 - atk.age / 0.84
    }
    const animation = actionFrame(f, atk)
    if (animation.part === 0) return
    const { move, face } = atk
    const special = move === 'special'
    const art = roster[f.kind].kit[move]
    const strike = art?.melee
    const projectile = move === 'follow' || special || ((move === 'low' || move === 'side') && !strike)
    if (art?.pattern === 'stomp' && f.ground < 0 && atk.age < 1.3) {
      f.vy = 1355
      atk.duration = Math.max(atk.duration, atk.age - atk.delay + 0.16)
      f.lock = 0.44
      if (animation.live) this.melee(f, atk, animation)
      return
    }
    if (art?.plunge) {
      if (animation.beat === 1) {
        this.melee(f, atk, animation)
        return
      }
      if (!atk.fired) {
        f.vy = 1320
        atk.fired = true
        this.emit('swing', f.id, move, r(f.x), r(f.y), face, 0)
      }
      if (f.ground >= 0) {
        this.cast(f, atk)
        f.lock = 0.384
        f.attack = null
      } else if (atk.age > 2.4) f.attack = null
      else this.melee(f, atk, animation)
      return
    }
    if (!atk.fired) {
      atk.fired = true
      if (move === 'dive' && forms[spec.style.form].fall && (spec.style.form === 'maul' || f.vy < 0))
        f.vy = forms[spec.style.form].fall
      if (special && !f.bot) {
        f.followTime = 1.2
      }
      if (!atk.primed && (art?.guard !== 'reply' || atk.reacted))
        this.emit('swing', f.id, move, r(f.x), r(f.y), face, smashes.has(move) ? atk.charge : f.combo)
      if (projectile && (!atk.primed || atk.charge >= 0.99)) this.cast(f, atk)
      if (strike) {
        const pattern = art.pattern
        if (pattern === 'stomp') this.emit('land', f.id, r(f.x), r(f.y))
        if (pattern === 'rebound') {
          f.vx = face * 1380
          f.vy = atk.fromAir ? 1090 : -135
          f.ground = -1
        }
        if (pattern === 'skid') {
          f.vx = face * 1040
          if (f.ground < 0) f.vy = 970
        }
        if (pattern === 'cleave') f.vx = face * (950 + 815 * atk.charge)
        if (pattern === 'throw') f.vx = face * 240
        if (pattern === 'vaultKick') {
          f.vx = face * 992
          if (f.ground < 0) f.vy = 315
        }
        if (pattern === 'crush' && !atk.detail?.snare) f.vx = 0
        if (pattern === 'pursuit') f.vx = face * 1190
      }
    }
    if (!animation.live) {
      if ((!aerials.has(move) && atk.age >= atk.delay + atk.duration + 0.082) || f.lock <= dt) f.attack = null
      return
    }
    if (projectile) return
    this.melee(f, atk, animation)
  }
  update(f, players) {
    if (f.dead) {
      f.dead = Math.max(0, f.dead - dt)
      if (!f.dead) this.spawn(f)
      return
    }
    if (f.freeze) {
      f.freeze = Math.max(0, f.freeze - dt)
      if (!f.freeze && !f.bot && f.launchTime && f.stun) steerLaunch(f)
      return
    }
    // Do not make a fractional rounding residue cost a full input frame.
    for (const key of timers) if (f[key] > 0) f[key] = f[key] <= dt + 1e-9 ? 0 : f[key] - dt
    const spec = roster[f.kind]
    if (!f.stun && f.slamBounce) f.slamBounce = 0
    // Hold the contact pose through hitstop. The first unfrozen tick opens the aerial cancel.
    if (f.attack?.move === 'side' && f.attack.hit?.size && spec.kit.side.pattern === 'vaultKick')
      f.attack = null
    const ai = f.bot
    const mask = ai ? this.ai(f, players) : f.mask
    const tap = ai ? mask : f.pressed
    f.pressed = 0
    // A neutral special can turn around during its first four startup frames.
    // Use the new direction edge so holding a side before B still picks Side B.
    if (
      f.reverseWindow &&
      f.attack?.move === 'special' &&
      !f.attack.fired &&
      !f.attack.primed &&
      horizontal(tap) === -f.face
    ) {
      f.reverseWindow = 0
      f.face = f.attack.face = -f.face
      f.vx = -f.vx
    }
    if (tap & buttons) {
      f.queue = (tap & buttons) | (ai ? mask & directions : (f.queuedInput ?? mask & directions))
      if (
        !ai &&
        f.ground >= 0 &&
        (tap & keys.grab || (!(tap & keys.jump) && mask & (keys.shield | keys.dash) && mask & keys.attack))
      ) {
        f.queue = keys.grab | (mask & directions)
        if (f.dash || f.guardTime) {
          f.lock = f.dash = f.inv = f.parry = f.guardTime = 0
        }
      }
      f.queuedFlick = !ai && f.flickTime > 0 && !!(f.queue & f.flickDir)
      f.queuedDash = !ai && f.sprintTime > 0 && !!horizontal(f.queue)
      f.queuedInput = 0
      const repeat = !ai && f.queue === keys.special && f.attack?.move === 'special'
      f.buffer = repeat ? Math.max(0.145, f.lock + 0.13) : 0.145
    }
    if (
      !ai &&
      !f.stun &&
      spec.discipline.weapon === 'silk' &&
      f.attack?.move === 'forwardAir' &&
      f.attack.detail?.linked &&
      tap & keys.attack &&
      f.ground < 0
    ) {
      // A fresh button press after the second heel connects commits to the
      // finisher. Holding Attack never loops the sequence.
      const freshness = f.attack.freshness
      f.attack = null
      this.start(f, 'forwardAir')
      f.attack.freshness = freshness
      f.attack.detail = { encore: true }
      f.vx = f.face * 365
      f.vy = Math.min(f.vy, -153)
      f.lock = 33 * dt
      f.queue = f.buffer = 0
    }
    if (
      !ai &&
      !f.stun &&
      spec.style.path === 'float' &&
      f.attack?.move === 'rise' &&
      f.attack.age >= 12 * dt &&
      f.ground < 0 &&
      (f.queue & (keys.attack | keys.power | keys.shield) || tap & keys.down)
    ) {
      if (tap & keys.down && !(f.queue & buttons)) f.vy = Math.max(198, f.vy)
      f.attack = null
      f.lock = 0
    }
    if (
      !ai &&
      !f.stun &&
      spec.style.form === 'blade' &&
      f.attack?.move === 'side' &&
      f.attack.detail?.connected &&
      f.queue & keys.jump &&
      (f.jumpGrace || f.jumps)
    ) {
      // A clean cut can be jumped out of. A block still makes Mike stop.
      f.attack = null
      f.lock = 0
    }
    if (!ai && !f.stun && spec.style.form === 'lance' && f.attack) {
      const a = f.attack
      if (a.move === 'special' && a.charging) {
        const early = a.charge < spec.kit.special.cancelUntil
        if (early && horizontal(tap) === -a.face) f.face = a.face = -a.face
        const cancel =
          tap & keys.jump && (f.jumps || f.jumpGrace)
            ? keys.jump
            : tap & keys.shield && !f.dashCd && (f.ground >= 0 || !f.airDodge)
              ? keys.shield
              : 0
        if (early && cancel) {
          f.attack = null
          f.specialCd = f.lock = f.reverseWindow = 0
          f.queue = cancel | (cancel === keys.shield && f.ground < 0 ? mask & directions : 0)
        }
      } else if (a.move === 'low' && !a.fired && a.age < a.delay - 0.154) {
        if (horizontal(tap) === -a.face) f.face = a.face = -a.face
        if (tap & keys.down && f.ground > 0 && f.ground !== 3) {
          f.ground = -1
          f.drop = 0.2
          f.vy = 221
          f.jumpGrace = 0
        }
      }
    }
    if (
      spec.style.path === 'piston' &&
      f.attack?.move === 'rise' &&
      f.attack.fromAir &&
      tap & (keys.special | keys.rise) &&
      !f.stun &&
      !ai
    ) {
      const a = f.attack
      if (a.age >= 4 * dt && a.age < 0.55 && a.charge < 1) {
        a.charge = Math.min(1, a.charge + 1 / 3)
        f.vy -= 196
      }
      f.queue = f.buffer = 0
    }
    f.buffer -= dt
    if (f.buffer <= 0) f.queue = 0
    const grabInput = !!(f.queue & keys.grab || (f.queue & keys.attack && f.queue & keys.dash))
    if (f.guardTime) {
      const guarding = mask & keys.shield || (mask & keys.dash && mask & keys.down)
      const escape = tap & (keys.jump | keys.rise) || (f.queue & keys.up && tap & (keys.special | keys.power))
      if (escape && !f.stun && !f.parry) {
        f.guardTime = f.lock = 0
        f.queue &= ~keys.shield
      } else if (!guarding || f.stun || f.ground < 0) {
        // A normal shield must settle before its release can parry. A
        // missed release costs recovery. Shield hitstun cannot be skipped.
        if (!ai && f.shieldHeld && f.ground >= 0 && !f.stun && !f.parry && f.lock <= 2 * dt && !f.queue) {
          f.parry = 4 * dt
          f.lock = 10 * dt
        }
        f.guardTime = 0
      } else if (mask & keys.shield && horizontal(tap) && !f.parry && !f.dashCd) {
        f.face = horizontal(tap)
        f.guardTime = f.lock = 0
        f.queue = keys.dash | (tap & directions)
        f.buffer = 0.1
      } else if (!f.parry) {
        f.lock = Math.max(f.lock, dt * 2)
        f.vx *= 0.7
      }
    }
    const dir = horizontal(mask | tap)
    f.downTime = mask & keys.down ? (f.downTime || 0) + dt : 0
    f.upTime = mask & keys.up ? (f.upTime || 0) + dt : 0
    if (!f.launchTime && (!ai || f.climbing || mask & keys.up) && this.climb(f, mask, dir)) return
    if (!ai && f.launchTime) {
      const dx = f.x - f.launchX,
        dy = f.y - f.launchY
      const span = Math.hypot(dx, dy)
      // Spending Dodge once the line goes gold cancels outward momentum.
      // Burning it early as an approach leaves only drift and recovery.
      if (f.queue & (keys.dash | keys.shield) && !f.dashCd && span >= catchDistance) {
        f.stun = f.launchTime = f.queue = 0
        f.attack = null
        f.inv = 0.15
        f.lock = f.dash = 0.129
        f.dashCd = dashTime * 1.6
        f.vx = (-dx / span) * 732
        f.vy = (-dy / span) * 525 - 140
        this.emit('save', f.id, r(f.x), r(f.y - 51))
      } else if (f.stun) {
        const steering = dir * f.vx < 0 ? 1520 : 450
        f.vx += dir * steering * dt
        if (f.vy < 0 && mask & keys.down) f.vy += 1400 * dt
        else if (f.vy > 0 && mask & keys.up) f.vy -= 850 * dt
        if (
          f.launchTime < tetherSeconds - 0.26 &&
          (f.queue & keys.rise || (f.queue & keys.special && f.queue & keys.up)) &&
          !f.riseCd &&
          f.vy >= -460
        )
          f.stun = 0
      }
    }
    if (
      !ai &&
      f.attack?.hit?.size &&
      (f.attack.move === 'attack' ||
        (spec.discipline.weapon === 'silk' &&
          aerials.has(f.attack.move) &&
          f.attack.age >= f.attack.delay + 0.08)) &&
      (f.attack.move !== 'attack' || f.combo !== spec.discipline.beats.length)
    ) {
      if (
        (f.queue & keys.rise && !f.riseCd) ||
        (f.queue & (keys.dash | keys.shield) && !f.dashCd && (f.ground >= 0 || !f.airDodge)) ||
        (f.queue & keys.special && !f[cooldownKey[command(f.queue, true, f.face)]]) ||
        (f.queue & keys.jump && f.jumps)
      ) {
        f.lock = 0
        f.attack = null
      }
    }
    if (
      !ai &&
      !f.stun &&
      f.queue === keys.special &&
      f.followTime &&
      f.attack?.move === 'special' &&
      f.attack.fired &&
      f.attack.age >= f.attack.delay + 0.08
    )
      f.lock = 0
    if (!f.stun && !f.lock) {
      const hopAttack = !ai && f.queue & keys.jump && f.queue & (keys.attack | keys.power)
      if (dir && !grabInput && !hopAttack && (f.ground >= 0 || ai)) f.face = dir
      const canDrop = f.ground > 0 && f.ground !== 3
      if (!ai && !hopAttack && canDrop && f.queue & keys.jump && f.queue & keys.down) {
        f.ground = -1
        f.drop = 0.18
        f.climbCd = 0.32
        f.vy = 150
      } else if (f.queue & keys.jump && (f.jumps > 0 || f.jumpGrace)) {
        f.hopWindow = !ai && (f.ground >= 0 || f.jumpGrace) ? 5 * dt : 0
        f.vy = -spec.jump * (f.jumps === 1 && !f.jumpGrace ? 0.91 : 1)
        f.jumps = f.jumpGrace ? 1 : f.jumps - 1
        f.ground = -1
        f.jumpGrace = 0
        f.drop = 0
        this.emit('jump', f.id, r(f.x), r(f.y))
      }
      if (
        f.ground > 0 &&
        f.ground !== 3 &&
        (ai ? mask & keys.down : f.downTime >= 0.16 && f.downTime < 0.18) &&
        !(f.queue & buttons) &&
        !f.attack
      ) {
        f.ground = -1
        f.drop = 0.18
        f.vy = 150
      }
      const action =
        f.queue || (f.jabHeld && f.comboCd && f.ground >= 0 && mask === keys.attack ? keys.attack : 0)
      const rush = !!f.queue && f.queuedDash
      const move = command(action, f.ground < 0, f.face, !!f.queue && f.queuedFlick && !rush, rush)
      if (f.hopWindow && aerials.has(move)) cutJump(f, spec)
      if (move) {
        if (f.launchTime && move === 'rise' && !f.riseCd) f.launchTime = 0
        const aim = horizontal(action)
        if (aim && move !== 'grab' && !aerials.has(move) && !(move === 'dash' && f.ground < 0)) f.face = aim
        this.start(f, move, action & keys.power ? keys.power : keys.attack, action)
      }
      f.queue = 0
    }
    if (f.hopWindow && !(mask & keys.jump)) cutJump(f, spec)
    if (f.stun) f.vx *= 0.993
    else if (f.evadeLanding && !f.dash) {
      f.vx *= 0.77
      f.vy *= 0.76
    } else if (f.attack?.move === 'grab') f.vx = 0
    else if (f.attack?.move === 'low' && spec.kit.low.pattern !== 'trap') {
      const art = spec.kit.low
      if (art.pattern === 'skid' && f.attack.fired) f.vx *= 0.969
      else if (art.pattern === 'rebound') f.vx *= 0.956
      else if (art.guard && f.attack.fired) f.vx = approach(f.vx, 0, 35)
      else f.vx = approach(f.vx, 0, 88)
    } else if (f.attack?.move === 'side' && spec.kit.side.melee) {
      const { age, delay, fired } = f.attack
      const style = spec.kit.side.pattern
      if (style === 'reap') {
        // A tap plants the feet. Keep forward held through the windup
        // to commit to the long step, including over the edge of a shelf.
        const step = age >= 7 * dt && age < delay + 4 * dt
        const reach = dir === f.attack.face
        if (step && f.ground < 0) {
          f.vx = f.attack.face * (reach ? 743 : 389)
          const aim = f.attack.detail?.angle
          f.vy = aim === 1 ? Math.max(f.vy, 326) : Math.min(f.vy, aim === -1 ? -136 : 119)
        } else f.vx = step && reach ? f.attack.face * 706 : approach(f.vx, 0, 156)
      } else if (f.attack.grip === 'vault') {
        const pull = f.attack.detail?.pull || 0
        f.vx = approach(f.vx, limit(dir * 493 + pull, -493, 493), 71)
        if (f.attack.gripFrame >= 17) f.vy = 1240
      } else if (style === 'vaultKick' && f.ground < 0 && f.attack.fired && mask & keys.down) {
        f.vx = f.attack.face * 776
        f.vy = 945
      } else if (style === 'pursuit') {
        const stopped = f.attack.hit.size || age >= delay + f.attack.duration - dt
        f.vx =
          !fired || stopped
            ? approach(f.vx, 0, stopped ? 342 : 156)
            : f.attack.face * (f.attack.fromAir ? 989 : 1190)
        if (fired && !stopped && f.attack.fromAir) f.vy = Math.min(f.vy, 107)
      } else if (style === 'crush') {
        if (!fired && age >= 6 * dt && age < 9 * dt && dir === f.attack.face && !f.attack.detail) {
          f.attack.detail = { snare: true }
          f.attack.delay = 0.216
          f.attack.duration = 0.157
        }
        if (f.attack.detail?.snare) {
          const caught = f.attack.grip === 'pin'
          f.vx = caught ? 0 : age < f.attack.delay + 5 * dt ? f.attack.face * 633 : approach(f.vx, 0, 111)
          if (caught && f.ground < 0) f.vy = 1130
        } else {
          f.vx = approach(f.vx, 0, 145)
          if (!fired && age > 0.14) f.inv = dt * 2
        }
      } else if (style === 'vaultKick' && fired) f.vx *= 0.969
      else if (style === 'cleave' && fired) {
        if (f.attack.hit.size || age + dt > delay + f.attack.duration) f.vx = 0
        else if (f.ground < 0) f.vy = -1900 * dt
      } else f.vx = approach(f.vx, 0, 79)
    } else if (f.attack?.move === 'rise') fly(f, spec.style)
    else if (spec.style.form === 'maul' && f.attack?.move === 'power' && !f.attack.charging) {
      const a = f.attack
      f.vx = a.age >= a.delay - 2 * dt && a.age < a.delay + a.duration ? a.face * (449 + 196 * a.charge) : 0
    } else if (
      !f.dash &&
      !(f.attack?.fired && spec.kit?.[f.attack.move]?.pattern === 'rush') &&
      f.attack?.move !== 'dashAttack' &&
      f.attack?.move !== 'sweep'
    ) {
      const topSpeed = !ai && f.ground < 0 ? (spec.motion.airSpeed ?? spec.speed) : spec.speed
      const speed =
        topSpeed * (ai ? (f.boss ? 0.82 : f.lastHit || f.beast ? 0.61 : 0.28) : 1) * (f.slow ? 0.51 : 1)
      const planted =
        f.attack?.charging ||
        (f.attack &&
          (spec.style.form === 'blade' || spec.style.form === 'lance') &&
          smashes.has(f.attack.move))
      const control =
        planted && f.ground >= 0 ? 0 : f.lock && f.ground >= 0 ? 0.5 : mask & keys.soft ? 0.55 : 1
      const accel = ai ? (f.ground >= 0 ? 4000 : 2120) : f.ground >= 0 ? spec.motion.accel : spec.motion.drift
      f.vx = approach(f.vx, speed * dir * control, accel * dt)
    }
    if (!f.stun && f.attack?.move === 'dashAttack') {
      const rush = spec.discipline.dash
      if (Math.round(f.attack.age * 60) === rush.turn) {
        f.vx = f.attack.face * rush.exitX
        if (rush.exitY) {
          f.vy = rush.exitY
          f.ground = -1
        }
      }
    }
    if (!f.stun && f.attack?.move === 'aerial' && !f.attack.hit.size) {
      const { flight } = spec.discipline
      const elapsed = Math.round((f.attack.age - f.attack.delay) * 60)
      if (flight === 'float' && elapsed < 9) f.vy = -1900 * dt
    }
    f.x += f.vx * dt
    if (f.ground >= 0 && (f.x < f.path[0] || f.x > f.path[1])) {
      const next = this.map.at(f.x)
      if (f.ground === 0 && f.x <= next.b && next.y <= f.y + 24) {
        if (next.y < f.y - 24) {
          f.vy = -Math.sqrt(3850 * (f.y - next.y + 9))
          f.ground = -1
          f.jumps = 1
        } else {
          f.path = next.path
          f.y = next.y
        }
      } else {
        f.ground = -1
        f.jumpGrace = 0.09
        f.jumps = 1
      }
    }
    this.saveFooting(f)
    if (f.ground === -1) {
      const old = f.y
      const kicking = f.attack?.move === 'dive'
      if (kicking && spec.style.form === 'maul' && !f.attack.fired && f.attack.age < 0.235)
        f.vy = Math.min(-32, f.vy)
      // A direction held through takeoff is not a fast-fall request. A fresh
      // down press on descent commits even if released before the next tick.
      if (
        !ai &&
        tap & keys.down &&
        !kicking &&
        !f.drop &&
        !f.dash &&
        !f.evadeLanding &&
        !f.stun &&
        !f.launchTime &&
        f.vy >= 0 &&
        (!f.attack || aerials.has(f.attack.move))
      )
        f.vy = Math.max(f.vy, spec.motion.fastFall)
      const fall = ai && mask & keys.down && !kicking && !f.stun && f.vy >= 0 ? 4580 : 1900
      if (!f.dash) f.vy = Math.min(1400, f.vy + fall * dt)
      f.y += f.vy * dt
      if (f.vy >= 0) {
        this.floor(f.x, old).forEach((platform) => {
          const [x1, x2, y, i] = platform
          if (f.drop && i > 0 && i !== 3) return
          if (f.x >= x1 && f.x <= x2 && old <= y && f.y >= y) {
            if (f.vy > 460) this.emit('land', f.id, r(f.x), y)
            f.y = y
            f.frillUsed = f.waltzUsed = 0
            const debt = f.silkDebt || 0
            f.silkDebt = 0
            f.vy = 0
            f.ground = i
            if (f.launchTime) {
              if (Math.hypot(f.x - f.launchX, y - f.launchY) < tetherLength) {
                f.launchTime = 0
                f.vx *= 0.49
              }
            }
            f.jumps = 2
            if (f.airDodge) f.dashCd = 0
            f.hopWindow = f.airDodge = 0
            if (f.evadeLanding) {
              f.evadeLanding = f.dash = f.inv = 0
              f.vx *= 0.25
              f.landing = f.lock = 10 * dt
            }
            f.path = platform
            if (f.slamBounce && f.stun) {
              // A close floor turns the plunge into one upward launch. Falling
              // out of stun or getting hit again clears the pending bounce.
              f.ground = -1
              f.y = y - 1
              f.vy = -f.slamBounce
              f.slamBounce = 0
              f.stun = Math.max(f.stun, 0.26)
              if (-f.vy > 875) {
                f.launchTime = tetherSeconds
                f.launchX = f.x
                f.launchY = y
              }
            }
            if (f.attack?.move === 'rise' && spec.style.path === 'swing') {
              // The floor, including a high platform, determines the impact frame.
              const a = f.attack
              a.duration = Math.ceil((a.age + 5 * dt - a.delay) * 1000) / 1000
              f.lock = 19 * dt
              f.vx = 0
            }
            if (aerials.has(f.attack?.move)) {
              f.landing = f.lock = landingFrames(f.kind, f.attack.move, f.attack.age + dt) / 60
              const spin = spec.style.form === 'lance' && f.attack.move === 'aerial' && actionFrame(f).live
              if (spin) {
                // A low finish shares the last beat of the spin. A target
                // already struck by the aerial finisher cannot take it twice.
                f.attack.detail = { land: true }
                f.attack.age = 0
              } else f.attack = null
              const link = (spin || spec.style.form === 'blade') && f.queue & keys.jump
              if (!link && f.queue & (keys.attack | keys.power)) f.queue = f.buffer = 0
            }
            if (debt && !f.stun && !f.bot && spec.discipline.weapon === 'silk') {
              f.landing = f.lock = Math.max(f.lock, f.landing || 0, (5 + debt * 6) * dt)
              if (f.attack?.move === 'rise' || f.attack?.move === 'side') f.attack = null
            }
            f.riseCd = 0
          }
        })
      }
    }
    if (f.launchTime) {
      const dx = f.x - f.launchX,
        dy = f.y - f.launchY
      if (dx * dx + dy * dy >= tetherLength * tetherLength) {
        this.knockout(f)
        return
      }
      if (dx * f.vx + dy * f.vy <= 0 || (!f.stun && Math.hypot(f.vx, f.vy) < 695)) f.launchTime = 0
    }
    if (!f.stun && !f.launchTime && f.y < -1210) {
      f.y = -1210
      f.vy = Math.max(0, f.vy)
    }
    this.act(f)
    if (f.y > 1820 || (!f.launchTime && f.y < -1420)) this.knockout(f)
  }
}

// Only the owner receives these fields. Other players need just the visible pose.
// Send integer controls and exact timer values so replay respects fractional lockouts.
const carry = [
  'mask',
  'pressed',
  'queuedInput',
  'queue',
  'queuedFlick',
  'queuedDash',
  'buffer',
  'combo',
  'downTime',
  'jumps',
  'lastDirection',
  'lastDirAt',
  'flickDir',
  'stun',
  'freeze',
  'lock',
  'dash',
  'parry',
  'comboCd',
  'jumpGrace',
  'drop',
  'flickTime',
  'sprintTime',
  'inv',
  'slow',
  'specialCd',
  'sideCd',
  'lowCd',
  'riseCd',
  'dashCd',
  'upTime',
  'climbing',
  'climbCd',
  'climbPause',
  'launchX',
  'launchY',
  'launchTime',
  'followTime',
  'guardTime',
  'frillUsed',
  'waltzUsed',
  'landing',
  'jabHeld',
  'hopWindow',
  'reverseWindow',
  'airDodge',
  'evadeLanding',
  'breathHeat',
  'slamBounce',
  'shieldHeld',
  'silkDebt',
]
export function ownerState(f, seq = 0, applied = 0) {
  const a = f.attack
  return [
    seq,
    applied,
    f.path,
    f.x,
    f.y,
    f.vx,
    f.vy,
    a
      ? [
          a.face,
          a.fired,
          a.heldBy,
          a.charge,
          !!a.hit?.size,
          a.age,
          a.delay,
          a.duration,
          !!a.reacted,
          !!a.primed,
          !!a.fromAir,
          ...(a.detail ? [a.detail] : []),
        ]
      : null,
    ...carry.map((k) => f[k] ?? 0),
  ]
}
export function readOwner(frame, packed) {
  const [, , path, x, y, vx, vy, a] = packed
  const f = {
    id: frame.key,
    kind: frame.kind,
    ground: frame.ground,
    face: frame.face,
    path,
    x,
    y,
    vx,
    vy,
    attack: null,
  }
  for (let i = 0; i < carry.length; i++) f[carry[i]] = packed[8 + i]
  if (a && frame.attack) {
    const [face, fired, heldBy, charge, hit, age, delay, duration, reacted, primed, fromAir, detail] = a
    f.attack = {
      ...frame.attack,
      detail,
      reacted,
      primed,
      fromAir,
      face,
      fired,
      heldBy,
      charge,
      hit: { size: hit ? 1 : 0 },
      age,
      delay,
      duration,
    }
  }
  return f
}
