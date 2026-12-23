import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { Battle, newProfile } from '../battle.mjs'
import { indexOf, keys } from '../public/world.js'
import { SnapshotReader } from '../public/snapshots.js'
import { offer, favor } from '../stories.mjs'

async function until(predicate) {
  const end = performance.now() + 4000
  while (!predicate()) {
    if (performance.now() > end) throw Error('Timed out waiting for ' + String(predicate))
    await wait(15)
  }
}
async function launch(file, seed) {
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: {
      ...process.env,
      WORLD_SEED: seed || process.env.WORLD_SEED,
      DATA_FILE: file,
      NPC_AI: 'off',
      HOST: '127.0.0.1',
      PORT: '0',
    },
  })
  const [line] = await once(server.stdout, 'data')
  const origin = line.toString().trim().split(' ').at(-1)
  return { origin, server }
}
async function stop(server) {
  if (server.exitCode === null) {
    server.kill('SIGTERM')
    await once(server, 'exit')
  }
}
test('retired saves and offline rankings keep progress with a playable portrait', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fighter-save-'))
  const file = join(dir, 'state.sqlite')
  let world
  try {
    world = await launch(file)
    const first = await joinWorld(world.origin)
    await stop(world.server)
    const db = new DatabaseSync(file)
    const row = db.prepare('SELECT data FROM players WHERE token=?').get(first.token)
    const p = JSON.parse(row.data)
    p.fighter = 35
    p.kos = 77
    p.bag.wood = 28
    db.prepare('UPDATE players SET data=?,kos=? WHERE token=?').run(JSON.stringify(p), p.kos, first.token)
    db.close()
    world = await launch(file)
    const other = await joinWorld(world.origin)
    other.send({ t: 'leaders' })
    await until(() => other.messages.some((m) => m.t === 'leaders'))
    const [leader] = other.messages.find((m) => m.t === 'leaders').rows
    assert.equal(leader.fighter, 0)
    assert.equal(leader.kos, 77)
    const player = await joinWorld(world.origin, first.token)
    assert.equal(player.p.uid, p.uid)
    assert.equal(player.p.bag.wood, 28)
    assert.equal(player.p.kos, 77)
    assert.equal(player.me[1], 0)
    player.socket.close()
    other.socket.close()
  } finally {
    if (world) await stop(world.server)
    rmSync(dir, { recursive: true, force: true })
  }
})
async function joinWorld(origin, token) {
  const socket = new WebSocket(origin.replace('http', 'ws') + '/play')
  const client = { socket, send: (m) => socket.send(JSON.stringify(m)), messages: [] }
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data)
    if (msg.t === 'hello') Object.assign(client, { id: msg.id, p: msg.p, token: msg.token, seed: msg.seed })
    if (msg.t === 'frame') client.me = msg.frames.find((f) => f[0] === client.id)
    else client.messages.push(msg)
  }
  await once(socket, 'open')
  client.send({ t: 'join', token })
  await until(() => client.me)
  return client
}
test(
  'WebSocket clients share one world, hits and chat, then resume from SQLite after a restart',
  { timeout: 16000 },
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'fighter-test-'))
    const file = join(dir, 'state.sqlite')
    let world
    try {
      world = await launch(file)
      const a = await joinWorld(world.origin)
      const b = await joinWorld(world.origin)
      assert.equal(a.seed, b.seed)
      assert.notEqual(a.token, b.token)
      b.send({ t: 'chat', text: 'At the shrine' })
      b.send({ t: 'i', mask: 32 })
      await until(() => a.me[7] > 0 && a.messages.some((m) => m.t === 'chat'))
      assert.equal(a.me[7], 19)
      assert.equal(a.messages.find((m) => m.t === 'chat').text, 'At the shrine')
      b.send({ t: 'hero', name: b.p.name, kind: 35 })
      await wait(160)
      assert.equal(b.me[1], 0)
      b.send({ t: 'hero', name: b.p.name, kind: 7 })
      await until(() => b.me[1] === 7 && b.messages.some((m) => m.t === 'saved'))
      await stop(world.server)
      world = await launch(file)
      const c = await joinWorld(world.origin, b.token)
      assert.equal(c.seed, b.seed)
      assert.equal(c.p.name, b.p.name)
      assert.equal(c.p.damage, 19)
      assert.equal(c.p.fighter, 7)
      assert.deepEqual(c.p.bag, b.p.bag)
      assert.equal(c.p.uid, b.p.uid)
      c.socket.close()
    } finally {
      if (world) await stop(world.server)
      rmSync(dir, { recursive: true, force: true })
    }
  },
)
test('giving the smith supplies unlocks one memory and increases trust once', () => {
  const road = new Battle()
  const p = newProfile('Rill')
  p.uid = 'test'
  road.add(1, p, () => {})
  const goro = road.fighters.get(-3)
  assert.equal(favor(goro, p).known, false)
  assert.equal(offer(goro, p), false)
  p.bag.wood = 2
  assert(offer(goro, p))
  assert.equal(favor(goro, p).known, true)
  assert.equal(offer(goro, p), false)
  assert.equal(goro.life.ties.test, 4)
  assert.equal(p.bag.wood, 1)
  assert.equal(p.stories[-3].title, 'A promise in brass')
})

test('the map locates a distant player without revealing their inventory or private memories', async () => {
  const { mapView } = await import('../atlas.mjs')
  const b = new Battle(298174)
  const a = b.add(1, newProfile('Ash'), () => {})
  const p = { ...newProfile('Flint'), position: 21600 }
  const f = b.add(2, p, () => {})
  const m = mapView(b, 0)
  assert(m.people.some((n) => n.key === a.id))
  const remote = m.people.find((n) => n.key === f.id)
  assert.equal(remote.name, 'Flint')
  assert.equal(remote.x, 21600)
  assert.equal(remote.role, 'Player')
  assert(!('profile' in remote))
  assert(m.people.every((n) => !('life' in n)))
  assert(m.people.some((n) => n.name === 'Anko' && n.level === 7))
  f.x = 21880
  assert.equal(mapView(b, 0).people.find((n) => n.key === f.id).x, 21880)
})

test(
  'live deployment replaces game logic without a new connection or player',
  { timeout: 12000 },
  async () => {
    const { copyFileSync, mkdirSync, readdirSync, symlinkSync, readFileSync, writeFileSync, chmodSync } =
      await import('node:fs')
    const { fileURLToPath } = await import('node:url')
    const base = new URL('../', import.meta.url)
    const dir = mkdtempSync(join(tmpdir(), 'fighter-live-'))
    let server
    try {
      // Match the live watcher so cloud-only duplicate copies stay outside the fixture.
      for (const name of readdirSync(base).filter((n) => /^[\w-]+\.mjs$/.test(n) || n === 'package.json'))
        copyFileSync(new URL(name, base), join(dir, name))
      mkdirSync(join(dir, 'public', 'art'), { recursive: true })
      symlinkSync(fileURLToPath(new URL('node_modules', base)), join(dir, 'node_modules'), 'dir')
      for (const f of readdirSync(new URL('public/', base)).filter((f) => /^[\w-]+\.js$/.test(f)))
        copyFileSync(new URL('public/' + f, base), join(dir, 'public', f))
      server = spawn(process.execPath, ['server.mjs'], {
        cwd: dir,
        env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DATA_FILE: ':memory:', NPC_AI: 'off' },
      })
      const origin = (await once(server.stdout, 'data'))[0].toString().trim().split(' ').at(-1)
      const a = await joinWorld(origin)
      chmodSync(join(dir, 'public', 'client.js'), 0o600)
      await wait(340)
      assert.equal(
        a.messages.filter((m) => m.t === 'build').length,
        0,
        'file attributes caused a spurious deployment',
      )
      a.send({ t: 'i', mask: 2 })
      await until(() => a.me[3] > 65)
      a.send({ t: 'i', mask: 0 })
      const before = a.me[3]
      const file = join(dir, 'public', 'fighters.js')
      const source = readFileSync(file, 'utf8')
      writeFileSync(file, source.replace('385', '388'))
      await until(() => a.messages.some((m) => m.t === 'build' && m.client))
      const code = await (await fetch(origin + '/fighters.js')).text()
      assert.match(code, /388/)
      assert.equal(a.socket.readyState, WebSocket.OPEN)
      assert.equal(a.messages.filter((m) => m.t === 'hello').length, 1)
      assert(a.me[3] >= before)
      a.send({ t: 'i', mask: 2 })
      await until(() => a.me[21] === 388)
      a.send({ t: 'i', mask: 0 })
      a.send({ t: 'atlas', center: 0 })
      await until(() => a.messages.find((m) => m.t === 'atlas')?.people.some((f) => f.key === a.id))
      a.socket.close()
    } finally {
      if (server) await stop(server)
      rmSync(dir, { recursive: true, force: true })
    }
  },
)

test('web preload and renderer request the same revision of the opening sheet', async () => {
  const { server, origin } = await launch(':memory:')
  try {
    const html = await (await fetch(origin)).text()
    const url = html.match(/href="(\/art\/arrival\.webp\?v=\d+)"/)?.[1]
    const module = html.match(/href="(\/stage\.js\?build=\d+)"/)?.[1]
    assert(url && module)
    const stage = await (await fetch(origin + module)).text()
    const versions = JSON.parse(stage.match(/const spriteVersions = (\{.*\})/)[1])
    assert.equal(url, '/art/arrival.webp?v=' + versions.arrival)
    const response = await fetch(origin + url)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'image/webp')
    assert.equal((await response.arrayBuffer()).byteLength, Number(response.headers.get('content-length')))
  } finally {
    await stop(server)
  }
})

test('compact snapshots match the original stream in combat, across regions and after resync', async () => {
  const { origin, server } = await launch(':memory:', '298174')
  const clients = []
  const matches = new Map(),
    readers = [new SnapshotReader(), new SnapshotReader()]
  let compared = 0,
    deltas = 0,
    crossings = 0,
    resets = 0,
    newRegion = 0
  try {
    for (let i = 0; i < 2; i++) {
      const socket = new WebSocket(origin.replace('http', 'ws') + '/play')
      clients.push(socket)
      socket.onmessage = ({ data }) => {
        const m = JSON.parse(data)
        if (m.t !== 'frame') return
        if (m.base != null) assert.equal(i, 1)
        if (i && m.base == null) resets++
        if (i && m.base != null) deltas++
        assert(readers[i].read(m))
        const players = m.frames.filter((f) => f[0] > 0)
        if (players.length !== 2) return
        const section = indexOf(players[i][3])
        if (i && section !== newRegion) {
          assert.equal(m.base, undefined)
          newRegion = section
          crossings++
        }
        if (indexOf(players[0][3]) !== indexOf(players[1][3])) return
        const frames = matches.get(m.tick) ?? []
        frames[i] = [m.frames, m.events, m.shots]
        if (frames[0] && frames[1]) {
          assert.deepEqual(frames[0], frames[1])
          compared++
          matches.delete(m.tick)
        } else matches.set(m.tick, frames)
      }
      await once(socket, 'open')
      socket.send(JSON.stringify({ t: 'join', live: true, compact: i }))
    }
    await until(() => compared >= 3 && deltas >= 2)
    for (const socket of clients) socket.send(JSON.stringify({ t: 'i', mask: keys.right }))
    await until(() => crossings > 0)
    const atCrossing = compared
    clients[0].send(JSON.stringify({ t: 'i', mask: 0 }))
    clients[1].send(JSON.stringify({ t: 'i', mask: keys.right | keys.special }))
    await until(() => compared >= atCrossing + 7)
    const before = resets
    clients[1].send(JSON.stringify({ t: 'compact' }))
    await until(() => resets > before)
    await until(() => compared >= atCrossing + 12)
  } finally {
    for (const socket of clients) socket.close()
    await stop(server)
  }
})
