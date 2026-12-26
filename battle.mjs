import { throws, launchThrow, clinches } from './public/throws.js'
import { gripPath } from './public/grips.js'
import { destination, partner } from './routines.mjs'
import { smashes, horizontal, vertical } from './public/commands.js'
import { Movement, stateOf, timers } from './public/movement.js'
import { actionFrame, contact, contactIndex } from './public/motion.js'
import { impact } from './arts.mjs'
import { cast, advanceShot } from './techniques.mjs'
import { personality, settleAway } from './stories.mjs'
import {
  roster,
  tetherSeconds,
  bossGoal,
  keys,
  limit,
  step as dt,
  indexOf,
  Landscape,
} from './public/world.js'

import { earn, progress } from './progress.mjs'
export { newProfile, claim, earn, witness, progress } from './progress.mjs'
const approachRange = 104
const r = Math.round
const ms = (x) => r(x * 1000)

export class Battle extends Movement {
  constructor(seed = 1, store = {}) {
    super()
    this.map = new Landscape(seed)
    this.fighters = new Map()
    this.humans = new Map()
    this.shots = []
    this.events = []
    this.time = 0
    this.serial = 0
    this.store = store
    this.buildings = store.buildings || []
    this.collected = store.collected || {}
    this.age = 0
  }
  get players() {
    return [...this.humans.values()]
  }
  emit(...e) {
    this.events.push(e)
  }
  spawn(f, initial = false) {
    let x = f.home,
      y = f.homeY
    if (!f.bot && !initial) {
      x = f.profile.camp ?? f.safe ?? 0
      const area = this.map.at(x)
      x = limit(x, area.a + 65, area.b - 65)
      y = area.y
    }
    const path = this.floor(x, y)[0] || this.map.at(x).path
    for (const key of timers) f[key] = 0
    Object.assign(f, {
      x,
      y: path[2],
      path,
      vx: 0,
      vy: 0,
      face: f.bot && x > this.map.at(x).i * 1080 ? -1 : 1,
      ground: path[3],
      jumps: 2,
      airDodge: 0,
      silkDebt: 0,
      shieldHeld: 0,
      damage: 0,
      dead: 0,
      lastHit: 0,
      lastTime: 0,
      inv: 0,
      combo: 0,
      queuedInput: 0,
      climbing: false,
      launchX: x,
      launchY: path[2],
      slamBounce: 0,
      upTime: 0,
      flickDir: 0,
      downTime: 0,
      lastDirection: 0,
      lastDirAt: -1,
      chain: null,
      mask: 0,
      pressed: 0,
      calm: 0.4,
      queue: 0,
      buffer: 0,
      attack: null,
      warning: 0,
      target: 0,
      carried: null,
      contributors: new Set(),
      safe: x,
    })
    if (f.bot && !initial) {
      f.life.injury = 0
      f.life.until = 0
    }
    if (!initial) this.emit('spawn', f.id, r(x), r(y))
  }
  add(id, profile, changed) {
    let x = profile.position ?? 0
    if (profile.position === null) {
      const count = this.players.filter((p) => Math.abs(p.x) < 450).length
      x = count ? (count % 2 ? -1 : 1) * ((Math.ceil(count / 2) * 143) % 423) : 0
    }
    const ground = this.map.at(x)
    const saved = this.floor(x, profile.elevation).find((p) => p[2] === profile.elevation)
    const f = {
      id,
      profile,
      changed,
      name: profile.name,
      kind: profile.fighter,
      home: saved ? x : limit(x, ground.a + 30, ground.b - 30),
      homeY: saved?.[2] ?? ground.y,
      skin: -1,
    }
    this.spawn(f, true)
    this.fighters.set(id, f)
    this.humans.set(id, f)
    this.populate()
    return f
  }
  remove(id) {
    if (!this.fighters.delete(id)) return
    this.humans.delete(id)
    this.shots = this.shots.filter((s) => s.owner !== id)
    for (const f of this.fighters.values()) f.contributors.delete(id)
  }
  populate() {
    const centers = new Set(this.players.map((p) => indexOf(p.x)))
    const wanted = new Set()
    for (const i of centers) for (let j = i - 2; j <= i + 2; j++) wanted.add(j)
    for (const i of wanted)
      for (const data of this.map.get(i).residents) {
        if (this.fighters.has(data.id)) continue
        const saved = this.store.loadLife?.(data.id)
        const identity = data.name + '|' + data.role
        const life =
          saved && (!saved.identity || saved.identity === identity)
            ? saved
            : {
                goal: 'patrol',
                thought: '',
                memory: [],
                ties: {},
                goods: 0,
                wins: 0,
              }
        life.identity = identity
        settleAway(life, Date.now())
        const f = {
          ...data,
          place: this.map.get(data.region).name,
          persona: personality(data, this.map),
          bot: true,
          life,
          level: data.level + Math.floor(life.wins / 3),
          wake: this.time,
        }
        this.fighters.set(f.id, f)
        this.spawn(f, true)
        if (life.x != null && Math.abs(life.x - f.home) < 1250) {
          const path = this.floor(life.x, life.y)[0]
          if (path) Object.assign(f, { x: life.x, y: path[2], path, ground: path[3] })
        }
        if (life.until > Date.now()) f.dead = (life.until - Date.now()) / 1000
        else if (life.injury && !life.until) f.damage = life.injury
      }
    for (const f of this.fighters.values())
      if (f.bot && !wanted.has(f.region) && !wanted.has(indexOf(f.x))) {
        this.store.saveLife?.(f)
        this.remove(f.id)
      }
  }
  enemy(a, b) {
    return a !== b && !b.dead
  }
  ai(f, players) {
    if (f.stun || f.lock) return 0
    const area = this.map.at(f.x)
    const high = f.homeY < 0
    const deep = f.homeY > 1000
    const route = high ? area.upper : deep ? area.lower : area.path
    if (f.climbing) return f.y > route[2] + 10 ? keys.up : 0
    const away = f.x > route[1] || f.x < route[0] || f.y > route[2] + 25
    if (away) {
      if (high || deep || f.y > area.y + 220) {
        const dir =
          f.x < route[0] + 50
            ? keys.right
            : f.x > route[1] - 50
              ? keys.left
              : f.x < f.home
                ? keys.right
                : keys.left
        if (f.ground >= 0 && f.y > route[2] + 180) {
          const ladder = area.ladders[0]
          if (Math.abs(f.x - ladder.x) > 28) return f.x < ladder.x ? keys.right : keys.left
          return keys.up
        }
        return dir | (f.vy > 10 ? (f.jumps ? keys.jump : keys.rise) : 0)
      }
      const dir =
        f.x < area.b ? keys.right : f.x - area.b < area.i * 1080 + 540 - f.x ? keys.left : keys.right
      return dir | (f.vy > 10 && f.y > area.y - 70 ? (f.jumps ? keys.jump : keys.rise) : 0)
    }
    if (f.warning > 0) return 0
    if (f.target) {
      const move = f.target
      f.target = 0
      f.think = f.boss ? 0.7 : Math.max(0.5, 1.2 - f.level * 0.034) + Math.random() * 0.45
      return move
    }
    const last = this.fighters.get(f.lastHit)
    let target =
      last && !last.dead && this.time - f.lastTime < 8 && Math.abs(f.x - last.x) < 790 ? last : null
    if (f.calm) return 0
    if (!target && f.beast && Math.abs(f.x - f.home) < 450) {
      let range = f.boss ? 540 : 320
      for (const p of players) {
        const d = Math.hypot(p.x - f.x, p.y - f.y)
        if (!p.dead && d < range && Math.abs(p.y - f.homeY) < 220 && Math.abs(p.x - f.home) < 510) {
          target = p
          range = d
        }
      }
    }
    if (!target && !f.beast && !(f.talking > Date.now()) && f.life.goal === 'hunt') {
      for (const wild of this.fighters.values()) {
        if (
          wild.beast &&
          wild !== f &&
          !wild.dead &&
          Math.abs(f.x - wild.x) < 530 &&
          Math.abs(f.y - wild.y) < 260
        ) {
          target = wild
          break
        }
      }
    }
    if (target && Math.abs(f.y - target.y) < 390) {
      const dx = target.x - f.x,
        dy = target.y - f.y,
        d = Math.abs(dx)
      f.face = dx >= 0 ? 1 : -1
      if (f.ground > 0 && f.ground !== 3 && dy > 75 && d < 210) return keys.down
      const walk = dx < 0 ? keys.left : keys.right
      if (d < 240 && dy < -115 && f.ground >= 0 && !f.wind) {
        f.wind = 0.55
        return keys.jump | walk
      }
      if (!f.think && Math.abs(dy) < 108) {
        if (d < approachRange + (f.boss ? 52 : 0))
          f.target = f.boss && !f.specialCd ? keys.special : keys.attack
        else if (
          !f.specialCd &&
          d < (f.boss ? 550 : roster[f.kind].kit.special.pattern === 'rush' ? 244 : 465)
        )
          f.target = keys.special
        if (f.target) {
          f.warning = f.boss ? 0.46 : 0.36
          return 0
        }
      }
      if (d < 64) return 0
      if ((dx > 0 && f.x > route[1] - 35) || (dx < 0 && f.x < route[0] + 35))
        return f.ground >= 0 ? keys.jump | walk : walk
      return walk
    }
    if (f.talking > Date.now()) return 0
    const life = f.life
    const home = this.map.get(f.region)
    const phase = (this.time + Math.abs(f.id) * 4) % 16
    let dest = limit(destination(f, home, phase, this.fighters), home.a + 70, home.b - 70)
    if (high || deep) {
      const shelf = high ? home.upper : home.lower
      dest = limit(dest, shelf[0] + 60, shelf[1] - 60)
      if (f.ground === 4 && f.y < shelf[2] - 40) return keys.down
    }
    const dx = dest - f.x,
      d = Math.abs(dx)
    if (f.ground > 0 && !high && !deep && d > 175) return keys.down
    if (f.ground === 0 && ((dx > 0 && f.x > area.b - 44) || (dx < 0 && f.x < area.a + 44)) && d > 90)
      return keys.jump | (dx > 0 ? keys.right : keys.left)
    if (d < 13 && !(f.ground === 0 && f.homeY < home.y - 110 && Math.abs(dest - f.home) < 80)) {
      if (life.goal === 'gather' && Date.now() - (life.gathered || 0) > 17000) {
        life.goods++
        life.gathered = Date.now()
      }
      if (life.goal === 'trade' && life.goods && Date.now() - (life.sold || 0) > 15000) {
        life.goods--
        life.gold = (life.gold || 0) + 4
        life.sold = Date.now()
      }
      if (life.goal === 'visit' && Date.now() - (life.visited || 0) > 40000) {
        const friend = partner(f, home)
        const other = this.fighters.get(friend?.id)
        if (other && !other.dead && Math.abs(f.y - other.y) < 100 && Math.abs(f.x - other.x) < 175) {
          life.memory.push('I visited ' + friend.name + ' on the road.')
          life.memory = life.memory.slice(-8)
          other.life.memory.push(f.name + ' came to see me.')
          other.life.memory = other.life.memory.slice(-8)
          life.social = 'I went to see ' + friend.name + ' in ' + home.name + '.'
          other.life.social = f.name + ' visited me in ' + home.name + '.'
          if (life.goods > other.life.goods + 1) {
            life.goods--
            other.life.goods++
            life.social += ' I gave them some of my supplies.'
            other.life.social += ' They brought me supplies.'
          }
        }
        life.visited = Date.now()
      }
      if (life.goal === 'rest' && f.damage > 0 && this.time - f.lastTime > 10)
        f.damage = Math.max(0, f.damage - 0.06)
      return 0
    }
    if (
      f.ground === 0 &&
      Math.abs(f.x - f.home) < 100 &&
      Math.abs(dest - f.home) < 80 &&
      f.homeY < home.y - 110 &&
      !f.wind
    ) {
      f.wind = 0.8
      return keys.jump
    }
    return dx > 0 ? keys.right : keys.left
  }
  cast(f, atk) {
    cast(this, f, atk)
  }
  melee(f, atk, animation) {
    const { move, face } = atk
    // A second contact needs a fresh intersection in the second swing.
    const side = move === 'side' && roster[f.kind].kit.side
    const low = move === 'low' && roster[f.kind].kit.low
    if (atk.grabbed) return
    const hits =
      animation.beat === 3
        ? (atk.landingHit ??= new Set())
        : animation.beat === 2
          ? (atk.followUp ??= new Set())
          : atk.hit
    for (const b of this.fighters.values()) {
      if (!this.enemy(f, b) || b.inv || hits.has(b.id)) continue
      if (Math.abs(b.x - f.x) > 620 || Math.abs(b.y - f.y) > 550) continue
      const index = contactIndex(animation.strokes, f.x, f.y, face, b, !!animation.weaponPose)
      if (index < 0) continue
      hits.add(b.id)
      atk.hit.add(b.id)
      const knockDir =
        move === 'backAir'
          ? -face
          : ['aerial', 'downPower', 'upPower', 'upTilt', 'upAir', 'rise'].includes(move)
            ? Math.sign(b.x - f.x) || face
            : face
      const grip = move === 'grab'
      const pin = side?.pattern === 'crush' && atk.detail?.snare
      const vault = side?.pattern === 'throw' || pin
      if ((grip || vault) && b.carried) continue
      if (grip && b.boss) continue
      if (grip || (vault && !b.boss && !b.parry && !this.guard(b, f))) {
        // The grip ends immediately if a third fighter interrupts either end.
        atk.grabbed = b.id
        b.guardTime = b.parry = b.slamBounce = 0
        if (pin) {
          atk.grip = 'pin'
          atk.gripFrame = 0
          f.lock = 2.3
          f.vx = f.jumpGrace = f.hopWindow = 0
          if (f.ground < 0) f.vy = 1130
        } else if (vault) {
          atk.grip = 'vault'
          atk.gripFrame = 0
          f.lock = 2.6
          f.ground = -1
          f.vx = f.jumpGrace = f.hopWindow = f.drop = 0
          f.vy = -790
        }
        b.carried = { by: f.id, age: this.age, dx: b.x - f.x, dy: b.y - f.y }
        b.attack = null
        b.climbing = false
        b.ground = -1
        b.launchTime = b.lock = b.dash = b.freeze = b.vx = b.vy = b.queue = b.pressed = 0
        b.stun = 0.09
        this.emit('guard', b.id, r(b.x), r(b.y - 53))
        break
      }
      this.hit(
        f,
        b,
        move,
        knockDir,
        atk.charge,
        false,
        side || low || undefined,
        animation,
        animation.parts?.[index],
      )
      if (side?.pattern === 'pursuit') {
        // A block stops the rush. Only a clean hit earns the follow-up.
        if (f.attack === atk) {
          atk.detail = { ...atk.detail, stopped: Math.round(atk.age * 60) }
          if (!atk.detail.connected) f.vx = -face * 108
        }
        break
      }
      if (side?.pattern === 'vaultKick' || atk.detail?.catchAt) break
      if (side?.pattern === 'throw') break
      if (f.attack !== atk) break
    }
  }

  carryThrow(b) {
    const { by, age, dx, dy } = b.carried
    const f = this.fighters.get(by)
    const atk = f?.attack
    if (!f || f.dead || f.stun || b.dead || atk?.grabbed !== b.id) {
      b.carried = null
      return
    }
    if (atk.move === 'grab') {
      const p = Math.min(1, (this.age - age) / 16)
      const d = b.carried
      const y = vertical(f.mask),
        x = horizontal(f.mask)
      if (y || x) d.direction = y < 0 ? 'up' : y > 0 ? 'down' : x === atk.face ? 'forward' : 'back'
      if (f.queue & keys.attack) {
        f.queue = f.buffer = 0
        if (!d.pummeled && p < 1) {
          d.pummeled = true
          d.clinch = 1
        }
      }
      if (d.clinch) {
        // Pause the throw clock. A third-party hit still breaks the hold.
        const n = d.clinch++
        const arc = Math.sin((n * Math.PI) / 10)
        d.age++
        atk.age -= dt
        f.lock += dt
        atk.grip = 'pummel'
        atk.gripFrame = n
        const [base, high] = gripPath(f.kind, d.direction || 'forward', p)
        b.x = f.x + (dx * (1 - p) + atk.face * base) * (1 - arc) + atk.face * 56 * arc
        b.y = f.y + (dy * (1 - p) - high) * (1 - arc) - arc * 8
        b.stun = 0.083
        if (n === 5 && contact(actionFrame(f).strokes, f.x, f.y, atk.face, b)) {
          const damage = clinches[roster[f.kind].discipline.weapon][1]
          this.recordHit(f, b, 'pummel', damage)
          this.emit('hit', f.id, b.id, r(b.x), r(b.y - 52), damage, atk.face, false)
        }
        if (n === 9) d.clinch = 0
        return
      }
      const direction = d.direction || 'forward'
      atk.grip = direction
      atk.gripFrame = Math.round(p * 16)
      const [across, lift] = gripPath(f.kind, direction, p)
      const behind = direction === 'back'
      b.x = f.x + dx * (1 - p) + atk.face * across
      b.y = f.y + dy * (1 - p) - lift
      b.stun = 0.083
      if (p === 1) {
        b.carried = null
        this.hit(f, b, 'grab', behind ? -atk.face : atk.face, 0, false, { direction })
      }
      return
    }
    if (atk.grip === 'pin') {
      const p = Math.min(1, atk.gripFrame / 13)
      const arc = Math.sin(p * Math.PI)
      b.x = f.x + dx * (1 - p) + atk.face * (99 * p + 14 * arc)
      b.y = f.y + dy * (1 - p) - 76 * arc - 5 * p
      b.stun = 0.09
      if (atk.gripFrame > 110 || (f.ground >= 0 && p === 1)) {
        b.carried = null
        f.attack = null
        f.lock = 0.35
        if (f.ground >= 0) {
          this.hit(f, b, 'side', atk.face, 0, false, {
            ...roster[f.kind].kit.side,
            pattern: 'pin',
            effect: 'hold',
            damage: 17,
          })
          this.emit('land', f.id, r(b.x), r(f.y))
        }
      }
      return
    }
    // Keep the passenger attached until real terrain stops the drop.
    // A missed landing over a chasm must not create an invisible impact.
    const n = atk.gripFrame
    const lift = Math.min(1, n / 6)
    const drop = limit((n - 15) / 10, 0, 1)
    // Throw weight stays with the healthier fighter. The passenger
    // can contest the landing without changing the thrower's final facing.
    const resistance = b.bot ? 0 : horizontal(b.mask)
    const pull = resistance * r(limit(228 + (f.damage - b.damage) * 3.6, 66, 605))
    if (pull !== (atk.detail?.pull || 0)) atk.detail = pull ? { pull } : undefined
    const dir = horizontal(f.mask) || -atk.face
    b.x = f.x + dx * (1 - lift) + dir * 79 * drop
    b.y = f.y + dy * (1 - lift) - 138 * lift + 119 * drop
    b.stun = 0.09
    if (f.ground >= 0 || n > 140) {
      b.carried = null
      f.attack = null
      if (f.ground >= 0) {
        b.y = f.y - 5
        this.hit(f, b, 'side', dir, 0, false, roster[f.kind].kit.side)
      }
    }
  }
  parry(f, b, melee) {
    b.guardTime = b.parry = b.lock = 0
    b.inv = 0.21
    b.dashCd = 0
    if (melee && !f.boss) {
      f.vx = Math.sign(f.x - b.x) * 245
      f.stun = 0.43
      f.attack = null
      f.lock = f.dash = f.inv = 0
      f.freeze = 0.048
    }
    this.emit('parry', b.id, r(b.x), r(b.y - 52))
  }
  guard(b, source) {
    const a = b.attack
    if (a?.move !== 'low' || a.fired || a.reacted || b.stun || b.bot) return
    const type = roster[b.kind].kit.low.guard
    if (type === 'reply' && a.age < 3 * dt) return
    return type
  }
  recordHit(f, b, move, damage) {
    b.chain = null
    b.hopWindow = b.airDodge = b.evadeLanding = b.slamBounce = 0
    b.jabHeld = 0
    b.damage = Math.min(999, b.damage + damage)
    b.lastHit = f.id
    b.lastTime = this.time
    b.contributors.add(f.id)
    if (b.bot && !f.bot && b.life.grudge !== f.profile.uid) {
      b.life.grudge = f.profile.uid
      b.life.memory.push(f.name + ' struck me on the road.')
      b.life.memory = b.life.memory.slice(-8)
    }
    if (!f.bot) {
      const p = f.profile
      if (f.chain?.target !== b.id || this.time - f.chain.time > 0.76)
        f.chain = { target: b.id, hits: 0, damage: 0 }
      f.chain.hits++
      f.chain.damage += damage
      f.chain.time = this.time
      if (f.chain.hits >= 2) this.emit('combo', f.id, f.chain.hits, f.chain.damage)
      p.damage += damage
      progress(p, move)
      progress(p, 'damage', damage)
      f.changed()
    }
  }
  hit(f, b, move, face, charge = 0, ranged = false, art, animation, part) {
    const { power: pow, kit, discipline } = roster[f.kind]
    const finisher = (move === 'attack' && f.combo === discipline.beats.length) || smashes.has(move)
    let base =
      {
        special: art?.damage ?? kit.special.damage,
        rise: kit.rise.damage,
        tilt: pow + 3,
        upTilt: pow + 1,
        dashAttack: pow + 5,
        upPower: pow + 6 + charge * 21,
        downPower: pow + 4 + charge * 19,
        upAir: pow + 4,
        forwardAir: pow + 6,
        backAir: pow + 8,
        dive: 18,
        aerial: pow + 4,
        side: (art?.damage ?? kit.side.damage) + charge * 15,
        low: kit.low.plunge ? 12 : kit.low.damage,
        grab: pow + throws[discipline.weapon][art?.direction ?? 'forward'][4],
        power: pow + 5 + charge * 23,
        sweep: pow + 1,
        mine: 27,
        quake: 22,
        vortex: 23,
        return: 12,
        rain: 11,
        mist: 15,
      }[move] ?? (finisher ? pow + 7 : pow)
    const relay = !f.bot && discipline.weapon === 'thruster'
    const twinKick = move === 'aerial' && !f.bot && (relay || discipline.weapon === 'stone')
    const coils = move === 'upAir' && !f.bot && discipline.weapon === 'magnet'
    if (twinKick) base = relay ? (animation?.beat === 1 ? 4 : 8) : animation?.beat === 1 ? 7 : 13
    if (coils) base = animation?.beat === 3 ? 7 : 3
    if (move === 'forwardAir' && animation?.encore) base = 8
    const archer = !f.bot && discipline.weapon === 'arrow'
    const point = archer && part === 'point'
    const axe = archer && part === 'axe'
    if (archer) {
      const last = animation?.beat === 3
      switch (move) {
        case 'attack':
          base = [3, 4, 7][(f.combo || 1) - 1]
          break
        case 'aerial':
          base = last ? 6 : 3
          break
        case 'upAir':
          base = last ? 8 : 3
          break
        case 'upPower':
          base = last ? 12 + charge * 14 : 4
          break
        case 'sweep':
          base = 9
          break
        case 'tilt':
          base = 12
          break
        case 'dashAttack':
          base = part === 'leaf' && Math.abs(b.x - f.x) > 119 ? 16 : 10
          break
        case 'forwardAir':
          base = point ? 15 : 7
          break
        case 'backAir':
          base = point ? 18 : 8
          break
        case 'power':
          base = (point ? 23 : 12) + charge * (point ? 20 : 11)
          break
        case 'side':
          base = point ? 19 : 10
          break
        case 'low':
          base = (axe ? kit.low.damage : 20) * (f.ground < 0 ? 0.82 : 1)
          break
        case 'dive':
          base = axe ? 22 : 12
          break
        case 'downPower':
          base = (axe ? 21 : 14) + charge * 17
          break
        case 'rise':
          base = 11
          break
      }
    }
    const shell = !f.bot && discipline.weapon === 'shell'
    if (shell) {
      const beat = animation?.beat
      switch (move) {
        case 'attack':
          base = finisher ? 9 : 6
          break
        case 'sweep':
          base = beat === 1 ? 6 : 9
          break
        case 'aerial':
          base = beat === 3 ? 8 : 4
          break
        case 'rise':
          base = beat === 3 ? 7 : 3
          break
        case 'forwardAir':
          base = 14
          break
        case 'backAir':
          base = 19
          break
        case 'upAir':
          base = 16
          break
        case 'dive':
          base = animation?.t <= 0.24 ? 19 : 12
          break
        case 'power':
          base = 24 + charge * 17
          break
        case 'upPower':
          base = (animation?.t < 0.6 ? 20 : 12) + charge * 15
          break
        case 'downPower':
          base = (beat === 1 ? 15 : 19) + charge * 14
          break
        case 'low':
          base = beat === 1 ? 5 : 18
          break
      }
    }
    const blade = !f.bot && discipline.weapon === 'fork'
    if (blade) {
      // Keep the setup hits light. A clean finisher should be worth committing to.
      switch (move) {
        case 'attack':
          base = [3, 3, 9][(f.combo || 1) - 1]
          break
        case 'aerial':
          base = animation?.t >= 0.48 ? 7 : 10
          break
        case 'sweep':
          base = 8
          break
        case 'upTilt':
          base = animation?.t > 0.52 ? 9 : 14
          break
        case 'forwardAir':
          base = 15
          break
        case 'backAir':
          base = 17
          break
        case 'downPower':
          base += animation?.t > 0.5 ? 5 : -2
          break
        case 'power':
          base = 23 + charge * 18
          break
        case 'rise':
          base = animation?.beat === 3 ? 11 : 9
          break
        case 'low':
          base = kit.low.damage + charge * 24
          break
      }
    }
    const guard = this.guard(b, f)
    if (guard) {
      const a = b.attack
      a.reacted = true
      b.inv = 0.156
      if (guard === 'reply') {
        b.face = a.face = Math.sign(f.x - b.x) || b.face
        if (!ranged && !f.boss) this.parry(f, b, true)
        // Store counter strength in the ordinary charge field so the pose and
        // the server agree on whether a retaliation was earned.
        a.charge = limit(base / 31, 0.13, 1)
        a.age = a.delay - 4 * dt
        b.lock = 0.45
      } else if (guard === 'weave') {
        if (!f.boss) {
          f.slow = 1.28
          if (!ranged) {
            f.attack = null
            f.stun = 0.397
            f.vx *= 0.1
          }
          b.x += limit(f.x - b.x, -140, 140) + Math.sign(f.x - b.x) * 41
          b.face = a.face = Math.sign(f.x - b.x) || -b.face
          b.ground = -1
          b.vy = -178
        }
        b.riseCd = 0
        a.age = a.delay
      }
      this.emit('guard', b.id, r(b.x), r(b.y - 48))
      return
    }
    if (b.parry) return this.parry(f, b, !ranged)
    if (
      art?.pattern === 'quarry' ||
      (art?.plunge && animation?.beat === 2) ||
      (art?.pattern === 'lance' && art.charged) ||
      (axe && (move === 'low' || (move === 'downPower' && charge >= 0.4)))
    )
      b.guardTime = 0
    if (b.guardTime && move !== 'grab' && art?.pattern !== 'quarry') {
      const guardBreak = f.kind === 5 && move === 'power' ? 0.5 : 0.72
      if (!smashes.has(move) || charge < guardBreak) {
        b.guardTime = Math.max(0, b.guardTime - 0.218)
        b.vx = face * 147
        b.lock = Math.max(b.lock, 0.095)
        if (!ranged) f.vx = -face * 156
        this.emit('guard', b.id, r(b.x), r(b.y - 48))
        return
      }
      b.guardTime = 0
    }
    if (
      ((b.kind === 0 &&
        (b.attack?.move === 'dashAttack' ||
          (b.attack?.move === 'aerial' && actionFrame(b).live) ||
          (b.attack?.move === 'tilt' && b.attack.age >= 4 * dt && b.attack.age < b.attack.delay))) ||
        (b.kind === 1 &&
          b.attack?.move === 'special' &&
          !b.attack.charging &&
          b.attack.charge >= 0.5 &&
          b.attack.age <= b.attack.delay + 3 * dt) ||
        (b.kind === 2 && b.attack?.move === 'dashAttack' && actionFrame(b).roll)) &&
      !b.bot &&
      !ranged &&
      (b.kind === 2 || (f.x - b.x) * b.face >= 0) &&
      !b.attack.armored &&
      ['attack', 'tilt', 'sweep', 'upTilt'].includes(move)
    ) {
      b.attack.armored = true
      this.emit('guard', b.id, r(b.x), r(b.y - 48))
      return
    }
    const held = !!b.carried
    b.carried = null
    const special = ['special', 'side', 'mine', 'vortex', 'quake', 'return', 'rain', 'mist'].includes(move)
    const multiplier = f.bot
      ? (f.boss ? 1.12 : 0.65) + Math.min(0.65, f.level * 0.022)
      : 1 + Math.min(0.2, (f.profile.level - 1) * 0.01) + 0.03 * f.profile.bag.shard
    const { form } = roster[f.kind].style
    let precision = 1
    if (form === 'blade' && move === 'power' && animation?.parts?.[0] === 'blade') {
      const [x, y, u, v, r] = animation.strokes[0]
      if (contact([[x + (u - x) * 0.73, y + (v - y) * 0.73, u, v, r]], f.x, f.y, f.face, b)) precision = 1.23
    }
    if (form === 'talon' && move === 'forwardAir') precision = animation?.t <= 0.23 ? 1.38 : 0.76
    const comboHit = animation?.beat
    // Only connected strikes count. Multiple active frames, two contacts
    // on one move and hitting a crowd all share the same adjustment.
    let freshness = 1
    if (
      !f.bot &&
      !ranged &&
      f.attack &&
      [
        'tilt',
        'sweep',
        'upTilt',
        'dashAttack',
        'aerial',
        'forwardAir',
        'backAir',
        'upAir',
        'dive',
        'power',
        'upPower',
        'downPower',
      ].includes(move)
    ) {
      if (f.attack.freshness === undefined) {
        const recent = f.lastStrike
        const repeats =
          recent?.move === move && this.time - recent.time < 3 ? Math.min(recent.repeats + 1, 3) : 0
        f.lastStrike = { move, repeats, time: this.time }
        f.attack.freshness = 1 - 0.09 * repeats
      }
      freshness = f.attack.freshness
    } else if (!f.bot) f.lastStrike = null
    const late = form === 'claw' && ['forwardAir', 'aerial', 'dive'].includes(move) && animation?.t > 0.42
    const damage = r(
      base *
        multiplier *
        precision *
        freshness *
        (shell || archer || twinKick || coils
          ? 1
          : late
            ? 0.6
            : comboHit === 1
              ? 0.43
              : comboHit === 2
                ? 0.79
                : 1),
    )
    this.recordHit(f, b, move, damage)
    if (
      !b.bot &&
      b.kind === 4 &&
      b.ground >= 0 &&
      !held &&
      !b.stun &&
      b.attack?.move === 'low' &&
      !b.attack.armored &&
      !b.attack.fired &&
      b.attack.age >= 0.26 &&
      damage <= 18 &&
      move !== 'grab' &&
      art?.pattern !== 'throw'
    ) {
      b.attack.armored = true
      this.emit('guard', b.id, r(b.x), r(b.y - 52))
      this.emit('hit', f.id, b.id, r(b.x), r(b.y - 52), damage, face, false)
      return
    }
    // Shell armor still costs damage. Grabs, air hits and strong strikes win.
    if (
      b.kind === 2 &&
      !b.bot &&
      b.ground >= 0 &&
      !b.stun &&
      !held &&
      move !== 'grab' &&
      !art?.plunge &&
      art?.pattern !== 'throw'
    ) {
      const a = b.attack
      const brace =
        a &&
        !a.armored &&
        !a.charging &&
        (smashes.has(a.move) || ['tilt', 'sweep', 'upTilt'].includes(a.move)) &&
        a.age >= a.delay - 5 * dt &&
        a.age <= a.delay + dt &&
        damage <= (smashes.has(a.move) ? 17 : 11)
      const light =
        b.damage < 73 && (art?.pattern === 'ember' || (move === 'attack' && !finisher && damage <= 10))
      if (brace || light) {
        if (brace) a.armored = true
        this.emit('guard', b.id, r(b.x), r(b.y - 57))
        this.emit('hit', f.id, b.id, r(b.x), r(b.y - 52), damage, face, false)
        return
      }
    }
    let force =
      (finisher ? 490 : special ? 391 : move === 'rise' ? 430 : 155) +
      b.damage * (finisher ? 9.35 : special || move === 'rise' ? 8.4 : 5.1)
    force = (force * (f.boss ? 1.18 : f.bot ? 0.84 : 1)) / roster[b.kind].mass
    if (move === 'attack' && !finisher) force = Math.min(force * 0.68, 246)
    force *= freshness * precision
    if (smashes.has(move)) force *= 0.84 + charge * 0.78
    if (move === 'side' && art?.pattern === 'cleave') force *= 1 + charge * 0.69
    if (archer && (move === 'side' || move === 'power' || move === 'forwardAir' || move === 'backAir')) {
      force *= point ? (move === 'side' ? 1.14 : 1.36) : 0.66
    }
    if (archer && move === 'low') force = (force + 208 / roster[b.kind].mass) * (axe ? 1.67 : 0.9)
    if (blade && move === 'low') force = (175 / roster[b.kind].mass + force) * (0.94 + charge * 0.53)
    if (blade && (move === 'forwardAir' || move === 'tilt')) force *= 1.26
    if (blade && move === 'backAir') force *= 1.17
    if (blade && move === 'downPower' && animation?.t > 0.5) force *= 1.24
    const goal = b.boss ? bossGoal(b.level) : 0
    if (b.boss) force = b.damage >= goal ? Math.max(force, finisher ? 1760 : 410) : Math.min(force * 0.3, 265)
    if (b.boss && b.damage < goal && (b.warning || b.target || b.attack)) {
      this.emit('hit', f.id, b.id, r(b.x), r(b.y - 52), damage, face, false)
      return
    }
    b.vx = face * force * (move === 'rise' ? 0.48 : 1)
    b.vy =
      move === 'dive' && b.ground < 0 ? 980 : -(move === 'rise' ? 580 + force * 0.56 : 131 + force * 0.425)
    b.stun = b.boss ? 0.11 : limit(0.12 + force / 2900, 0.16, 0.65)

    const effect =
      art?.effect ??
      (move === 'power'
        ? kit?.heavy
        : move === 'aerial'
          ? discipline.airHit
          : move === 'attack' && finisher
            ? discipline.finish
            : move === 'dashAttack'
              ? discipline.dash.hit
              : move === 'rise'
                ? { ice: 'slow', hook: 'sky' }[kit?.rise.type]
                : null)
    if (effect) impact(effect, f, b, face, force, damage)
    if (art?.pattern === 'pursuit' && relay && f.attack && !b.boss) {
      const air = f.attack.fromAir
      f.attack.detail = { ...f.attack.detail, connected: true }
      f.vx = face * (air ? 109 : 251)
      f.vy = air ? -649 : -506
      f.ground = -1
      f.lock = air ? 0.22 : 0.116
      b.vx = face * (air ? 164 : limit((90 - (b.x - f.x) * face) * 4.8 + force * 0.14, -269, 412))
      b.vy = air && b.ground < 0 ? 1057 + force * 0.43 : -558 - force * 0.37
      b.stun = 0.412
    }
    if (art?.pattern === 'pin' && !b.boss) {
      b.vy = -127
      b.vx = face * 158
      b.stun = 0.48
    }
    if (move === 'grab') launchThrow(f, b, face, art?.direction ?? 'forward', force, discipline.weapon)
    if (move === 'low') {
      if (art?.plunge && !b.boss && b.ground < 0) b.vy = 1230
      if (art?.pattern === 'rebound') {
        f.vy = -511
        f.vx = -face * 216
        f.ground = -1
        f.lock = 0.106
      }
    }
    if (move === 'rise' && !b.boss) {
      switch (discipline.weapon) {
        case 'arrow':
          if (b.ground < 0 && f.y - b.y > 32) {
            f.vx = limit((b.x - f.x) * 4.3, -448, 448)
            // The vine retracts at the catch. Don't let it hit a second
            // opponent as the player is already vaulting away.
            if (f.attack?.move === 'rise') {
              f.attack.detail = { pin: [r(b.x), r(b.y - 32)], catchAt: Math.round(f.attack.age * 60) }
            }
            f.vy = -1254
            f.lock = 0.15
            f.hopWindow = 0
            b.vx = face * 112
            b.vy = b.damage > 68 ? 1160 + force * 0.22 : -455
            b.stun = 0.39
          }
          break
        case 'stone':
          b.vy = 1210
          b.vx = face * 233
          f.vy = -1002
          break
        case 'thruster':
          f.vy = -940
          f.dashCd = f.airDodge = 0
          f.lock = 0.095
          f.jumps = 1
          break
        case 'silk':
          if (!f.waltzUsed) {
            f.riseCd = 0
            f.waltzUsed = 1
          }
          b.vy = f.vy * 0.84
          b.vx = face * 145
          b.stun = 0.256
          f.lock = 0.11
          f.sideCd = 0
          break
      }
    }
    if (move === 'side' && art?.pattern === 'vaultKick') {
      // Bring even a tip hit within reach of the first buffered aerial.
      f.vx = face * 320
      f.lock = 0.035
      f.riseCd = 0
      if (!b.boss) {
        b.vx = face * limit((72 - (b.x - f.x) * face) / 0.16, -760, 480)
        b.vy = -550
      }
    }
    if (move === 'side' && art?.pattern === 'crush' && !b.boss && b.ground >= 0) {
      b.vy = -652 - force * 0.92
      b.vx = face * force * 0.26
    }
    if (!b.boss) {
      if (move === 'upAir' || move === 'upTilt' || move === 'upPower') {
        b.vx = face * force * (move === 'upTilt' ? 0.32 : 0.19)
        b.vy = -(move === 'upTilt' ? 517 : 633) - force * (move === 'upPower' ? 1.1 : 0.67)
      }
      if (move === 'tilt' || move === 'dashAttack' || move === 'backAir' || move === 'forwardAir') {
        b.vx *= move === 'backAir' ? 1.74 : 1.33
        b.vy *= move === 'dashAttack' ? 1.46 : 1.12
      }
      if (move === 'downPower') {
        b.vx *= 1.3
        b.vy = -145 - force * 0.25
        const hit = { inward: 'pull', fault: 'lift', reverse: 'cross', late: 'push' }[discipline.ground]
        if (hit) impact(hit, f, b, face, force, damage)
      }
      if (move === 'sweep' || move === 'quake' || move === 'vortex' || move === 'mine') {
        b.vx *= 0.39
        b.vy = -580 - force * 0.42
      }
      if (form === 'claw' && move === 'upPower' && animation?.t >= 0.68) {
        b.vx = face * force * 1.22
        b.vy = b.ground < 0 ? 1140 : -450
      }
      if (move === 'aerial' && discipline.weapon === 'silk') f.riseCd = 0
      if (move === 'power' && discipline.weapon === 'stone') b.vx *= 1.27
      if (move === 'power' && discipline.weapon === 'thruster') b.vx *= 1.34
      if (comboHit === 1) impact('hold', f, b, face, force, damage)
      else if (move === 'tilt') {
        if (form === 'claw') impact('push', f, b, face, force, damage)
        if (form === 'ribbon') {
          b.vx = -face * (743 + force * 0.64)
          b.vy = -428
          b.stun = 0.36
        }
        if (form === 'talon' || form === 'fist') {
          impact('lift', f, b, face, force, damage)
          if (form === 'talon') {
            f.ground = -1
            f.vy = -509
          }
        }
      }
      if (move === 'forwardAir') {
        if (form === 'talon') {
          impact('spring', f, b, face, force, damage)
          b.vx *= precision > 1 ? 1.62 : 0.86
        }
        if (form === 'ribbon' && f.attack) {
          // Both heels must land on the same rival. Contacts with a shield
          // are recorded for collision suppression, but never open the link.
          if (comboHit === 1) (f.attack.firstHeel ??= new Set()).add(b.id)
          if (comboHit === 2) {
            f.sideCd = 0
            if (f.attack.firstHeel?.has(b.id)) f.attack.detail = { linked: true }
          }
        }
        if (form === 'fist') impact('lift', f, b, face, force, damage)
        if (form === 'claw') b.vx *= 1.14
        if (form === 'orbit' || form === 'ribbon') impact('pull', f, b, face, force, damage)
        if (form === 'ribbon' && comboHit === 2) {
          b.vx = f.vx * 0.53 + face * 101
          b.vy = f.vy * 0.67 - 169
          b.stun = 0.276
        }
        if (form === 'ribbon' && animation?.encore) {
          b.vx = face * force * 0.69
          b.vy = -502 - force * 1.21
          f.vy = -308
        }
      }
      if (move === 'backAir') {
        if (form === 'claw' && b.ground < 0 && animation?.t > 0.33) b.vy = 1195
        if (form === 'orbit') {
          f.vx = face * 588
          f.vy = -207
        }
        if (form === 'ribbon') {
          f.sideCd = 0
          f.vy = -378
        }
        if (form === 'talon') f.dashCd = f.airDodge = 0
      }
      if (move === 'upAir') {
        if (form === 'ribbon') {
          f.vy = -575
          b.vy = -647
        }
        if (form === 'orbit') b.slow = 0.75
        if (form === 'fist') b.vy *= 1.22
      }
      if (twinKick) {
        if (comboHit === 1) {
          b.vx = limit(f.vx * 0.68 + (f.x + face * (relay ? 82 : 67) - b.x) * 3, -470, 470)
          b.vy = f.vy * 0.36 - (relay ? 272 : 195)
          b.stun = relay ? 0.46 : 0.37
        } else {
          b.vx = face * force * (relay ? 1.38 : 1.88)
          b.vy = -(relay ? 290 : 156) - 0.57 * force
        }
      }
      if (coils) {
        if (comboHit < 3) {
          b.vx = limit((f.x - b.x) * 4.3 + f.vx, -510, 510)
          b.vy = f.vy - 258
          b.stun = 0.244
        } else {
          b.vx = face * 0.24 * force
          b.vy = -624 - force * 1.23
        }
      }
      if (move === 'upTilt' && form === 'talon') {
        f.vy = -512
        f.ground = -1
      }
      if (move === 'sweep' && form === 'claw') {
        b.vx *= 0.34
        b.vy = -116
        b.stun = 0.37
      }
      if (move === 'sweep' && form === 'orbit') b.slow = 0.94
      if (move === 'sweep' && form === 'ribbon') {
        b.vx = -face * 389
        b.stun = 0.36
      }
      if (form === 'claw' && move === 'aerial' && animation?.t > 0.42) {
        b.vx *= 0.42
        b.vy = -178
        b.stun = 0.239
      }
      if (move === 'dive') {
        if (form === 'orbit' && part === 'jet') {
          f.vy = -422
          b.vy = b.ground < 0 ? 1204 : -435
        }
        if (form === 'claw' && (animation?.t > 0.37 || b.ground >= 0)) {
          b.vy = -240 - force * 0.56
          b.vx *= 0.6
        }
        if (form === 'talon') {
          f.vy = -675
          f.ground = -1
        }
      }
      if (archer) {
        if (move === 'attack' && !finisher) impact('hold', f, b, face, force, damage)
        if (move === 'aerial' || move === 'upAir' || move === 'upPower') {
          const bow = move === 'aerial'
          if (comboHit < 3) {
            b.vx = f.vx + limit((f.x - b.x) * 4.6, -456, 456)
            b.vy = (f.ground >= 0 ? 0 : f.vy) - (bow ? 88 : 308)
            b.stun = 0.28
          } else if (bow) {
            const landing = f.attack?.detail?.land
            b.vx = face * (landing ? 250 : 174) + 0.26 * f.vx
            b.vy = -(landing ? 439 : 382) - 0.3 * force
            b.stun = landing ? 0.493 : 0.391
          } else {
            b.vx = face * force * 0.21
            b.vy = -536 - force * (move === 'upPower' ? 1.27 : 1.52)
          }
        }
        if (move === 'sweep') {
          b.vx = limit((f.x + face * 56 - b.x) * 2.9, -397, 397)
          b.vy = -517 - 0.61 * force
          b.stun = 0.59
        }
        if (move === 'power') {
          const aim = f.attack?.detail?.angle || 0
          b.vy = -163 - force * (0.44 - 0.29 * aim)
        }
        if (move === 'side') {
          b.vx = face * force * 1.28
          b.vy = -(point ? 310 : 164) - force * (0.48 + 0.52 * (animation?.t ?? 0))
          if (point && animation?.angle === 1 && b.ground < 0 && b.y > f.y + 41) {
            b.vy = 1021 + force * 0.37
            b.vx *= 0.36
          } else if (animation?.angle === -1) {
            b.vy -= 259
            b.vx *= 0.71
          }
        }
        if (move === 'low') {
          b.vx = face * force * 0.87
          b.vy = -414 - force * 1.07
        }
        if (move === 'dive') {
          const spike = axe && b.ground < 0 && b.y > f.y + 28
          b.vx *= spike ? 0.16 : 0.77
          b.vy = spike ? 1237 + 0.53 * force : -331 - force * 0.91
        }
      }
      if (shell) {
        if (art?.pattern === 'ember') {
          b.vx = face * (76 + 9 * damage)
          b.vy = -73
          b.stun = 0.093
        }
        if (move === 'attack' && !finisher) impact('hold', f, b, face, force, damage)
        if (move === 'sweep' && comboHit === 2) {
          b.vx = face * force * 1.18
          b.vy = -238 - force * 0.44
        }
        if (move === 'forwardAir') {
          b.vx = face * force * 1.58
          b.vy = -240 - force * 0.58
        }
        if (move === 'backAir') {
          b.vx = face * force * 2.41
          b.vy = -177 - force * 0.54
        }
        if (move === 'upAir') b.vy = -558 - force * 1.67
        if (move === 'upPower' && animation?.t >= 0.6) {
          b.vx = face * force * 0.81
          b.vy = -261 - force * 0.54
        }
        if (move === 'downPower') {
          b.vx = face * force * (comboHit === 1 ? 1.07 : 1.45)
          b.vy = -184 - force * 0.35
        }
        if (move === 'power') {
          b.vx *= 1.22
          b.vy = -164 - force * 0.51
        }
        if (move === 'dive') {
          const spike = b.ground < 0 && b.y > f.y && animation?.t <= 0.24
          b.vx *= spike ? 0.16 : 1.22
          b.vy = spike ? 1200 + force * 0.31 : -469 - force * 0.69
        }
        if (move === 'aerial' || move === 'rise') {
          if (comboHit < 3) {
            // Bring the victim along with the moving shell without teleporting
            // them. Each contact still needs a fresh intersection.
            b.vx = f.vx + limit((f.x - b.x) * 4, -320, 320)
            b.vy = f.ground >= 0 ? -165 : f.vy - 63
            b.stun = 0.284
          } else if (move === 'aerial') {
            b.vx = face * force * 0.49
            b.vy = -433 - force * 0.54
            b.stun = 0.475
          } else {
            b.vx = face * force * (f.ground >= 0 ? 1.18 : 0.62)
            b.vy = -351 - force * (f.ground >= 0 ? 0.43 : 0.85)
          }
        }
        if (move === 'low') {
          b.vx = limit((f.x - b.x) * 4.5, -543, 543)
          b.vy = comboHit === 1 ? -655 : 1240
          if (comboHit === 2) b.slamBounce = Math.min(2280, 591 + force * 1.57)
          b.stun = 0.34
        }
      }
      if (blade && move === 'side' && art?.pattern === 'cleave' && f.attack?.move === 'side') {
        f.attack.detail = { connected: true }
      }
      if (move === 'tilt' && animation?.angle && ['frill', 'fork', 'shell'].includes(discipline.weapon)) {
        b.vy = animation.angle < 0 ? -434 - force * 0.93 : -116 - force * 0.26
        b.vx *= animation.angle < 0 ? 0.74 : 1.09
      }
      if (blade) {
        // Launch the opponent into the next cut. Mike keeps his own jump arc.
        if (move === 'aerial' || move === 'sweep') {
          const soft = move === 'aerial' && animation?.t >= 0.48
          b.vx = face * force * (soft ? 0.16 : 0.34)
          b.vy = -(soft ? 445 : 503) - force * 0.58
          b.stun = limit((move === 'sweep' ? 0.478 : 0.419) + force / 4900, 0.43, 0.54)
        }
        if (move === 'upAir') b.vy = -575 - force * 1.65
        if (move === 'upTilt') b.vy = -494 - force * (animation?.t > 0.52 ? 0.82 : 1.42)
        if (art?.pattern === 'kiln') b.vy = -570 - force * (0.5 + 0.7 * (art.heat ?? 0))
        if (move === 'attack' && !finisher) impact('hold', f, b, face, force, damage)
        if (move === 'dive') {
          const spike = b.ground < 0 && animation?.t <= 0.5 && b.y > f.y + 32 && Math.abs(b.x - f.x) < 79
          b.vy = spike ? 1120 + force * 0.33 : -278 - force * 0.49
          b.vx *= spike ? 0.19 : 0.81
        }
        if (move === 'rise') {
          if (comboHit === 1) {
            b.vx = limit((f.x + face * 57 - b.x) * 2.25, -295, 295)
            b.vy = Math.min(-720, f.vy - 65)
            if (f.attack?.age < 0.11) b.vy = -1160
            b.stun = 0.56
          } else if (comboHit === 2) {
            b.vx = face * 62
            b.vy = 1310
            b.stun = 0.36
          } else {
            b.vx = face * force * 1.15
            b.vy = -354 - force * 0.68
          }
        }
      }
    }
    // Damage changes impulse, never the outcome. A launch is measured from
    // this contact, irrespective of region, elevation or camera position.
    const speed = Math.hypot(b.vx, b.vy)
    if (speed > 875 && (!b.boss || b.damage >= goal)) {
      const cap = Math.min(1, 2690 / speed)
      b.vx *= cap
      b.vy *= cap
      b.launchX = b.x
      b.launchY = b.y
      b.launchTime = tetherSeconds
      b.stun = limit(0.17 + speed / 5100, 0.3, 0.56)
    } else b.launchTime = 0
    b.climbing = false
    b.ground = -1

    b.warning = b.target = b.lock = b.dash = 0
    if (!b.boss) b.think = 0.35
    b.attack = null
    b.freeze = force > 850 ? 0.072 : 0.038
    if (smashes.has(move)) b.freeze += 0.054 * charge
    if (!ranged) f.freeze = b.freeze
    if (f.attack && move === 'attack' && !finisher) f.lock = Math.min(f.lock, 0.142)
    this.emit('hit', f.id, b.id, r(b.x), r(b.y - 52), damage, face, force > 800)
  }

  knockout(b) {
    b.carried = null
    b.climbing = false
    const killer = this.time - b.lastTime < 8 ? this.fighters.get(b.lastHit) : null
    let winners = killer && !killer.bot ? [killer] : []
    if (b.boss) winners = this.players.filter((p) => b.contributors.has(p.id))
    b.launchTime = 0
    b.dead = b.boss ? 24 : b.bot ? 10 : 1.5
    b.mask = b.pressed = 0
    if (!b.bot) {
      b.profile.falls++
      b.changed()
    } else {
      b.life.until = Date.now() + ms(b.dead)
      b.life.memory.push(killer ? 'I fell to ' + killer.name + '.' : 'I fell into a ravine.')
      b.life.memory = b.life.memory.slice(-8)
    }
    if (killer?.bot) {
      killer.life.wins++
      if (killer.life.wins % 3 === 0) killer.level++
      killer.life.memory.push('I defeated ' + b.name + '.')
      killer.life.memory = killer.life.memory.slice(-8)
    }
    const xp = b.boss ? 135 : !b.bot ? 60 : b.beast ? 45 : 22
    const coins = b.boss ? 85 : !b.bot ? 30 : b.beast ? 18 : 9
    if (b.boss && winners.length) this.store.bossFell?.(b)
    for (const winner of winners) {
      const p = winner.profile
      p.kos++
      if (b.boss) {
        p.bosses++
        progress(p, 'boss')
      }
      if (b.beast) {
        p.bag.ash += b.boss ? 3 : 1
        progress(p, 'beast')
      }
      earn(p, xp, coins)
      winner.changed()
    }
    this.emit(
      'ko',
      b.id,
      killer?.id ?? 0,
      r(b.x),
      r(b.y),
      winners.map((w) => w.id),
      xp,
      coins,
    )
  }
  tick() {
    this.time += dt
    if (++this.age % 45 === 0) this.populate()
    const players = this.players
    for (const f of this.fighters.values()) {
      if (f.carried) continue
      if (
        (f.attack?.grip === 'vault' || f.attack?.grip === 'pin') &&
        this.fighters.get(f.attack.grabbed)?.carried?.by !== f.id
      ) {
        f.attack = null
        f.lock = 0.16
      }
      this.update(f, players)
    }
    for (const f of this.fighters.values()) if (f.carried) this.carryThrow(f)
    this.shots = this.shots.filter((s) => advanceShot(this, s))
    for (const f of players) {
      // A recall ends with its last projectile. Never consume a second B on an empty field.
      if (
        f.followTime &&
        ['magnet', 'stone', 'frill', 'arrow', 'fork'].includes(roster[f.kind].discipline.weapon) &&
        !this.shots.some((s) => s.owner === f.id && s.neutral)
      )
        f.followTime = 0
    }
  }

  snapshot() {
    const frames = [...this.fighters.values()].map((f) => {
      const state = stateOf(f)
      return [
        f.id,
        f.kind,
        f.name,
        r(f.x),
        r(f.y),
        f.face,
        state,
        r(f.damage),
        ms(f.dead),
        ms(f.inv),
        ms(f.dashCd),
        ms(f.specialCd),
        ms(f.riseCd),
        f.profile?.trail || 0,
        ms(f.slow),
        ms(f.warning),
        f.skin,
        f.profile?.level ?? f.level,
        !!f.boss,
        !!f.beast,
        r((f.attack?.charge || 0) * 100),
        r(f.vx),
        r(f.vy),
        ms(f.sideCd || 0),
        ms(f.lowCd || 0),
        f.attack
          ? [
              f.attack.move,
              r(f.attack.age * 60),
              ms(f.attack.delay),
              ms(f.attack.duration),
              f.attack.combo || f.combo,
              ...(f.attack.grip
                ? [f.attack.grip, f.attack.gripFrame]
                : f.attack.detail
                  ? [null, null, f.attack.detail]
                  : []),
            ]
          : null,
        f.ground,
        ms(f.followTime || 0),
        ...(f.launchTime ? [[r(f.launchX), r(f.launchY), ms(f.launchTime)]] : []),
      ]
    })
    return {
      t: 'frame',
      frames,
      shots: this.shots.map((s) => [
        s.sid,
        s.kind,
        r(s.x),
        r(s.y),
        Math.sign(s.vx) || s.face,
        s.art?.pattern ?? s.type,
        ms(s.life),
        ms(s.delay || 0),
        ...(s.art ? [r(s.radius), s.owner, r(s.vy), r(s.vx)] : []),
      ]),
      events: this.events.splice(0),
    }
  }
}
