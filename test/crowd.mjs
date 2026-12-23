import { SnapshotReader } from '../public/snapshots.js'
import { roster } from '../public/world.js'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
const server = spawn(process.execPath, ['server.mjs'], {
  cwd: new URL('../', import.meta.url),
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0', NPC_AI: 'off', DATA_FILE: ':memory:' },
})
const total = 100
const sockets = []
const counts = []
const equipped = new Set()
const reader = new SnapshotReader()
let wire = 0,
  full = 0
let online = 0,
  players = 0,
  hits = 0
try {
  const [line] = await once(server.stdout, 'data')
  const url = line.toString().trim().split(' ').at(-1).replace('http', 'ws') + '/play'
  for (let i = 0; i < total; i++) {
    const w = new WebSocket(url)
    counts[i] = 0
    sockets.push(w)
    w.onmessage = ({ data }) => {
      if (data.startsWith('{"t":"hello"'))
        w.send(JSON.stringify({ t: 'hero', kind: i % roster.length, name: 'Player' + i }))
      if (data.startsWith('{"t":"profile"')) equipped.add(JSON.parse(data).p.fighter)
      if (data.startsWith('{"t":"frame"')) {
        counts[i]++
        if (i === 0) {
          const m = JSON.parse(data)
          wire += Buffer.byteLength(data)
          assert(reader.read(m))
          delete m.base
          full += Buffer.byteLength(JSON.stringify(m))
          players = Math.max(players, m.frames.filter((f) => f[0] > 0).length)
          hits += m.events.filter((e) => e[0] === 'hit').length
        }
      } else if (i === 0) {
        const m = JSON.parse(data)
        if (m.t === 'world') online = m.online
      }
    }
    w.onopen = () => w.send('{"t":"join","live":true,"compact":1}')
    if (i % 10 === 9) await wait(65)
  }
  await wait(1000)
  assert.equal(online, total)
  assert.equal(players, total)
  counts.fill(0)
  const start = performance.now()
  for (let k = 0; k < 12; k++) {
    sockets.forEach((w, i) =>
      w.send(
        JSON.stringify({
          t: 'i',
          mask: (i % 2 ? 1 : 2) | ((i + k) % 5 === 0 ? 8 : i % 8 === 0 ? 16 : (k + i) % 3 === 0 ? 32 : 0),
        }),
      ),
    )
    await wait(320)
  }
  const seconds = (performance.now() - start) / 1000
  assert(sockets.every((w) => w.readyState === 1))
  const slowest = Math.min(...counts)
  assert(slowest / seconds >= 20)
  assert(hits > 0)
  assert.equal(equipped.size, roster.length)
  console.log({
    online,
    players,
    fighters: equipped.size,
    hits,
    seconds,
    bytesSavedPercent: Math.round((1 - wire / full) * 100),
    minimumSnapshots: slowest,
    slowestRate: slowest / seconds,
  })
} finally {
  for (const w of sockets) w.close()
  server.kill('SIGTERM')
}
