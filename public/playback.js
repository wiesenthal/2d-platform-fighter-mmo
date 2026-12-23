import { Movement, stateOf, travelOnCast, readOwner } from './movement.js'
import { limit, step } from './world.js'

const ms = step * 1000
// Delayed TCP bursts can deliver several seconds of old snapshots in order.
// Keep the established clock during a burst, resync after a real disconnect.
const resetAfter = 4000
const travelTicks = 210
const combatTicks = 30
const copyActor = (f) => ({ ...f, attack: f.attack && { ...f.attack } })
const mix = (a, b, t) => a + (b - a) * t
const lerpPos = (a, b, t) => (Math.abs(a - b) > 155 ? b : mix(a, b, t))

// Use the display timestamp for motion. Callback lateness changes independently
// of refresh rate, especially while the browser composites a scrolling scene.
// Track its usual offset slowly so an isolated stall cannot move the world twice.
export class DisplayClock {
  sample(frame, now) {
    const dt = frame - this.last
    const late = limit(now - frame, 0, 50)
    if (!this.last || dt > 250 || dt < 0) this.offset = late
    else this.offset += limit((late - this.offset) * 0.045, -0.012 * dt, 0.012 * dt)
    this.last = frame
    return frame + this.offset
  }
}

// Integrate the camera over the path between the last two samples. Following
// only the endpoint pulls a runner back and forth as frame duration varies.
export function followCamera(camera, previous, current, seconds, rate = 10) {
  if (seconds > 0.4 || Math.abs(current - camera) > 950) return current
  if (seconds <= 0) return camera
  const k = rate * seconds
  const amount = -Math.expm1(-k)
  const travel = current - (previous ?? current)
  return camera + (current - camera) * amount + travel * (1 - amount - amount / k)
}

// Keep only enough snapshots to interpolate the next display frame. Retain
// ordered combat events even when a TCP burst contains a whole second of play.
export class FrameInbox {
  pending = []
  events = []
  push(packet, at) {
    if (packet.tick <= this.pending.at(-1)?.packet.tick) return
    this.pending.push({ packet, at })
    if (this.pending.length > 4) this.pending.shift()
    for (const event of packet.events) this.events.push(event)
  }
  flush(history, display) {
    if (!this.pending.length) return
    const latest = this.pending.pop()
    for (const { packet, at } of this.pending) history(packet, at)
    this.pending.length = 0
    latest.packet.events = this.events
    this.events = []
    display(latest.packet, latest.at)
  }
}

// Sample the server's fixed ticks on a continuous clock. A late packet cannot
// reset interpolation, and consecutive packets can arrive in the same frame.
export class Playback {
  constructor() {
    this.buffer = []
    this.delay = 2.3
    this.view = -Infinity
  }
  now(at) {
    return (at - this.zero) / ms
  }
  push(packet, frames, at) {
    const tick = packet.tick
    const sample = at - tick * ms
    if (
      this.zero == null ||
      at - this.lastTime > resetAfter ||
      this.now(at) - tick > resetAfter / ms ||
      this.latest >= tick
    ) {
      this.zero = sample
      this.delayedSince = null
      this.buffer.length = 0
      this.view = -Infinity
      this.delay = 2.3
    } else {
      const gap = sample - this.zero
      // On a batched first delivery, the newest tick gives a much tighter
      // bound on clock offset than the first one. Keep small jitter filtered.
      if (gap < 200) {
        this.delayedSince = null
        this.zero = Math.min(sample + 3, this.zero + limit(gap * (gap < 0 ? 0.4 : 0.015), -1.5, 0.25))
      } else if (
        this.delayedSince == null ||
        at - this.lastTime > 175 ||
        Math.abs(gap - this.delayFloor) > 100
      ) {
        this.delayedSince = at
        this.delayFloor = gap
      } else if (at - this.delayedSince >= 1250) {
        // A server pause leaves a persistent offset instead of a draining queue.
        this.zero += this.delayFloor
        this.delayedSince = null
      }
      const desired = 2.25 + limit(gap / ms, 0, 2)
      this.delay += limit(desired - this.delay, -0.03, 0.1)
    }
    this.latest = tick
    this.lastTime = at
    this.buffer.push({ tick, frames, shots: packet.shots })
    if (this.buffer.length > 6) this.buffer.shift()
  }
  sample(at) {
    const list = this.buffer
    if (!list.length) return
    const t = (this.view = Math.max(this.view, Math.min(this.latest + 6, this.now(at) - this.delay)))
    let next = 0
    while (next < list.length - 1 && list[next].tick < t) next++
    const a = list[Math.max(0, next - 1)],
      b = list[next]
    const u = limit((t - a.tick) / (b.tick - a.tick || 1), 0, 1)
    const ahead = Math.max(0, t - b.tick) * step
    return { a, b, u, ahead }
  }
}
export function remotePose(f, clock) {
  if (!clock) return f
  const { a, b, u, ahead } = clock
  const end = b.frames.get(f.key) ?? f
  const start = a.frames.get(f.key) ?? end
  if (end.dead || start.dead || end.kind !== start.kind || Math.hypot(end.x - start.x, end.y - start.y) > 160)
    return end.dead ? f : end
  const base = u < 0.5 ? start : end
  let attack = base.attack
  if (
    start.attack &&
    end.attack &&
    start.attack.move === end.attack.move &&
    end.attack.age >= start.attack.age
  )
    attack = { ...attack, age: mix(start.attack.age, end.attack.age, u) }
  return {
    ...base,
    attack,
    flash: f.flash,
    x: mix(start.x, end.x, u) + end.vx * ahead,
    y: mix(start.y, end.y, u) + end.vy * ahead,
  }
}
export function drawShots(clock, shots) {
  if (!clock) return shots
  const { a, b, u, ahead } = clock
  if (!b.shots.length || a === b) return b.shots
  const before = new Map(a.shots.map((s) => [s[0], s]))
  return b.shots.map((end) => {
    const start = before.get(end[0])
    if (!start || end[5] !== start[5] || end[7] > 0) return end
    const shot = end.slice()
    const elapsed = (b.tick - a.tick) * step
    for (const axis of [2, 3]) {
      const speed = elapsed ? limit((end[axis] - start[axis]) / elapsed, -1600, 1600) : 0
      shot[axis] = lerpPos(start[axis], end[axis], u) + speed * ahead
    }
    return shot
  })
}

// Local motion is replayed from the last authoritative snapshot. Never simulate
// other players, damage, loot, or a knock-out here. The server owns those.
export class Prediction extends Movement {
  constructor(map) {
    super()
    this.map = map
    this.seq = 0
    this.pending = []
    this.lead = 0
    this.offsetX = 0
    this.offsetY = 0
    this.frameTime = 0
  }
  emit() {}
  melee() {}
  knockout(f) {
    // Stop a speculative fall at the bottom. Only a real frame can respawn us.
    f.waiting = true
    f.vx = f.vy = 0
  }
  cast(f, atk) {
    travelOnCast(f, atk)
  }
  queue(mask, at, flick) {
    this.checkpoint = null
    const seq = ++this.seq
    this.pending.push({ seq, mask, at, flick })
    if (this.pending.length > 96) this.pending.shift()
    return seq
  }
  timeline(at) {
    return (at - this.zero) / ms + this.lead
  }
  accept(frame, packet, clock, buildings, at) {
    const packed = packet.own
    const [seq, applied] = packed
    const reset =
      !this.base ||
      frame.dead ||
      frame.kind !== this.base.kind ||
      at - this.received > resetAfter ||
      this.tick >= packet.tick
    // Do not rewind a moving player once for every overdue snapshot. Wait
    // for the tail of the batch unless a hit, respawn or swap intervenes.
    const late = clock.now(at) - packet.tick > 15
    if (
      !reset &&
      late &&
      at - this.received < 3000 &&
      !frame.attack &&
      !frame.tether &&
      frame.state !== 'hurt' &&
      !this.base.stun &&
      !this.base.launchTime &&
      !this.base.freeze &&
      !this.base.attack
    )
      return
    const before = !reset && this.simulate(at)
    this.checkpoint = null
    this.seq = Math.max(this.seq, seq)
    while (this.pending.length && this.pending[0].seq <= seq) {
      const command = this.pending.shift()
      if (command.seq !== seq) continue
      // The tick that consumed this command estimates round-trip delay independently
      // from packet batching. Anchor the first response immediately.
      const observed = limit(applied - 0.5 - clock.now(command.at), 0, 12)
      this.lead = this.measured ? mix(this.lead, observed, 0.25) : observed
      this.measured = true
    }
    this.zero = clock.zero
    this.tick = packet.tick
    this.buildings = buildings
    this.received = at
    this.base = frame.dead ? null : readOwner(frame, packed)
    if (reset) {
      this.offsetX = this.offsetY = 0
      if (frame.dead) this.pending.length = 0
      return
    }
    const fresh = this.simulate(at)
    if (before && fresh) {
      this.offsetX += before.x - fresh.x
      this.offsetY += before.y - fresh.y
      if (Math.hypot(this.offsetX, this.offsetY) > 115 || fresh.stun || fresh.freeze) {
        this.offsetX = this.offsetY = 0
      }
    }
  }
  simulate(at) {
    if (!this.base) return
    const base = this.base
    const first = this.pending[0]
    // If the server hasn't acknowledged the first input, keep its local start
    // time intact. This also covers the very first jump on a slow link.
    const shift = first ? Math.max(0, this.tick - Math.floor(this.timeline(first.at))) : 0
    // Travel over known terrain stays responsive through long packet gaps.
    // Limit prediction after a hit, when another player can change the outcome.
    const horizon = base.stun || base.freeze || base.launchTime ? combatTicks : travelTicks
    const target = limit(this.timeline(at) + shift, this.tick, this.tick + horizon)
    const last = Math.ceil(target)
    const whole = Math.floor(target)
    const cached = this.checkpoint?.tick <= whole ? this.checkpoint : null
    const f = copyActor(cached?.actor ?? base)
    let j = cached?.command ?? 0
    for (let i = (cached?.tick ?? this.tick) + 1; i <= last && !f.waiting; i++) {
      this.time = (i - 1) * step
      while (j < this.pending.length && this.timeline(this.pending[j].at) + shift < i) {
        const { mask, flick } = this.pending[j++]
        this.input(f, mask, flick)
      }
      const px = f.x,
        py = f.y
      this.time = i * step
      this.update(f)
      // Reuse complete ticks between animation frames. Fractional drawing
      // coordinates never feed back into the next physics step.
      if (i === whole && whole - this.tick >= 8)
        this.checkpoint = { tick: i, command: j, actor: copyActor(f) }
      if (i === last && i > target) {
        f.x = lerpPos(px, f.x, 1 + target - i)
        f.y = lerpPos(py, f.y, 1 + target - i)
      }
    }
    return f
  }
  sample(frame, at) {
    if (!this.base || frame.dead || frame.kind !== this.base.kind) return frame
    const f = this.simulate(at)
    const decay = Math.exp(-Math.max(0, at - this.frameTime) / 48)
    this.offsetX *= decay
    this.offsetY *= decay
    this.frameTime = at
    const state = stateOf(f)
    if (state !== this.state) this.since = at
    this.state = state
    return {
      ...frame,
      x: f.x + this.offsetX,
      y: f.y + this.offsetY,
      face: f.face,
      ground: f.ground,
      vx: f.vx,
      vy: f.vy,
      inv: f.inv * 1000,
      tether: f.launchTime ? [f.launchX, f.launchY, f.launchTime * 1000] : null,
      attack: f.attack,
      charge: Math.round((f.attack?.charge || 0) * 100),
      since: this.since,
      state,
    }
  }
}
