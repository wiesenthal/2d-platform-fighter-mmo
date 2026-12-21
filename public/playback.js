import { Movement, stateOf, travelOnCast, readOwner } from './movement.js'
import { limit, step } from './world.js'

const ms = step * 1000
const mix = (a, b, t) => a + (b - a) * t
const lerpPos = (a, b, t) => (Math.abs(a - b) > 155 ? b : mix(a, b, t))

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
    if (this.zero == null || at - this.lastTime > 500 || this.latest >= tick) {
      this.zero = sample
      this.buffer.length = 0
      this.view = -Infinity
      this.delay = 2.3
    } else {
      const gap = sample - this.zero
      // On a batched first delivery, the newest tick gives a much tighter
      // bound on clock offset than the first one. Keep small jitter filtered.
      this.zero = Math.min(sample + 3, this.zero + limit(gap * (gap < 0 ? 0.4 : 0.015), -1.5, 0.25))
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
  knockout() {}
  cast(f, atk) {
    travelOnCast(f, atk)
  }
  queue(mask, at) {
    const seq = ++this.seq
    this.pending.push({ seq, mask, at })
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
      at - this.received > 440 ||
      this.tick >= packet.tick
    const before = !reset && this.simulate(at)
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
    const f = { ...base, attack: base.attack && { ...base.attack } }
    const first = this.pending[0]
    // If the server hasn't acknowledged the first input, keep its local start
    // time intact. This also covers the very first jump on a slow link.
    const shift = first ? Math.max(0, this.tick - Math.floor(this.timeline(first.at))) : 0
    // Bound speculative movement even if the socket stalls. Allow a 300 ms
    // batch plus the input lead of up to 12 ticks before freezing in place.
    const target = limit(this.timeline(at) + shift, this.tick, this.tick + 30)
    const last = Math.ceil(target)
    let j = 0
    for (let i = this.tick + 1; i <= last; i++) {
      this.time = (i - 1) * step
      while (j < this.pending.length && this.timeline(this.pending[j].at) + shift < i) {
        this.input(f, this.pending[j++].mask)
      }
      const px = f.x,
        py = f.y
      this.time = i * step
      this.update(f)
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
