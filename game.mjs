import { changes, frameIndex } from './public/snapshots.js'
import { preview, clips } from './preview.mjs'
import { mkdirSync, statSync, readdirSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join, extname, dirname } from 'node:path'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { Battle, newProfile, claim, witness } from './battle.mjs'
import { ownerState } from './public/movement.js'
import { roster, trails, step, indexOf, inputMask } from './public/world.js'
import { mapView } from './atlas.mjs'
import { invite, shareStatus, startShare } from './share.mjs'
import { offer, personality } from './stories.mjs'
import { Minds, detail, remember } from './minds.mjs'
import { CloudChat } from './cloud-chat.mjs'
import { Chronicle } from './chronicle.mjs'
import { reachable, craft, trade, demolish, gather, nearbyChanges } from './economy.mjs'
import { WebSocket } from 'ws'
import { Landscape } from './public/world.js'

// Keep a returning player's inventory and history even when a slot has retired.
const playableId = (id) => (Number.isInteger(id) && roster[id] ? id : 0)

const root = fileURLToPath(new URL('./public/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
}
const bad = (res, code) => {
  res.writeHead(code)
  res.end()
}
export function install(runtime, restartModel = false) {
  const { server, ws } = runtime
  function artVersions() {
    return Object.fromEntries(
      readdirSync(join(root, 'art'))
        .filter((f) => /\.(png|webp)$/.test(f))
        .map((f) => [f.slice(0, -extname(f).length), Math.floor(statSync(join(root, 'art', f)).mtimeMs)]),
    )
  }
  async function http(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return bad(res, 405)
    if (req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
      res.end(
        JSON.stringify({
          game: '2D Platform Fighter MMO',
          online: sessions.size,
          model: minds.dialogueLabel,
          build: runtime.build,
        }),
      )
      return
    }
    if (process.env.PUBLIC_ORIGIN) return bad(res, 404)
    const raw = req.url.split('?')[0]
    const path = raw === '/' ? '/index.html' : raw
    const comparison = path.match(/^\/moves-(\w+)\.json$/)
    if (comparison && clips.has(comparison[1])) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' })
      return res.end(JSON.stringify(roster.map((_, i) => preview(i, comparison[1], true))))
    }
    if (!/^\/(?:art\/|fonts\/)?[\w-]+\.[\w]+$/.test(path) || !types[extname(path)]) return bad(res, 404)
    try {
      let source = join(root, path)
      let type = types[extname(path)]
      if (path.startsWith('/art/') && path.endsWith('.png') && req.headers.accept?.includes('image/webp')) {
        const compressed = join(root, 'delivery', path.slice(5, -4) + '.webp')
        if (statSync(compressed, { throwIfNoEntry: false })?.mtimeMs >= statSync(source).mtimeMs) {
          source = compressed
          type = 'image/webp'
        }
      }
      const build = runtime.build
      let body = await readFile(source)
      if (path === '/stage.js')
        body = Buffer.from(
          body.toString().replace('/* sprite revisions */ {}', JSON.stringify(artVersions())),
        )
      if (path === '/index.html' || path === '/style.css') {
        const versions = artVersions()
        body = Buffer.from(
          body
            .toString()
            .replace(/\/art\/([\w-]+)\.(?:png|webp)/g, (path, name) => path + '?v=' + versions[name]),
        )
      }
      if (path === '/index.html' || path === '/compare.html')
        body = Buffer.from(body.toString().replace(/(\/[\w-]+\.js)"/g, '$1?build=' + build + '"'))
      if (path.endsWith('.js')) {
        const rev = req.url.match(/[?&]build=([0-9]+)/)?.[1] || build
        body = Buffer.from(
          body.toString().replace(/(from\s+['"]\.\/[\w-]+\.js)(['"])/g, '$1?build=' + rev + '$2'),
        )
      }
      res.writeHead(200, {
        'Content-Type': type,
        Vary: 'Accept',
        'Content-Length': body.byteLength,
        'Cache-Control': /\.(png|webp|woff2)$/.test(path) ? 'public, max-age=3600' : 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'self'; base-uri 'none'",
      })
      res.end(req.method === 'HEAD' ? null : body)
    } catch {
      bad(res, 404)
    }
  }
  const filename = process.env.DATA_FILE || fileURLToPath(new URL('./data/world.sqlite', import.meta.url))
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true })
  const db = (runtime.db ??= new DatabaseSync(filename))
  db.exec(
    'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS players(token TEXT PRIMARY KEY,data TEXT NOT NULL, kos INTEGER); CREATE INDEX IF NOT EXISTS ranking ON players(kos DESC)',
  )
  const find = db.prepare('SELECT data FROM players WHERE token=?')
  const upsert = db.prepare('INSERT OR REPLACE INTO players(token,data,kos) VALUES(?,?,?)')
  const best = db.prepare('SELECT data FROM players WHERE kos>0 ORDER BY kos DESC LIMIT 12')
  const count = db.prepare('SELECT count(*) AS n FROM players')
  const sessions = (runtime.sessions ??= new Map())
  const tokens = (runtime.tokens ??= new Set())

  runtime.serial ??= count.get().n
  function send(sock, data) {
    if (sock.readyState === WebSocket.OPEN && sock.bufferedAmount < 65536) {
      sock.send(typeof data === 'string' ? data : JSON.stringify(data))
      return true
    }
  }
  function broadcast(data, group = sessions.values()) {
    const message = JSON.stringify(data)
    for (const s of group) send(s.sock, message)
  }
  db.exec('CREATE TABLE IF NOT EXISTS state(key TEXT PRIMARY KEY,data TEXT NOT NULL)')
  const read = db.prepare('SELECT data FROM state WHERE key=?')
  const write = db.prepare('INSERT OR REPLACE INTO state(key,data) VALUES(?,?)')
  const load = (key) => JSON.parse(read.get(key)?.data ?? 'null')
  const put = (key, data) => write.run(key, JSON.stringify(data))
  const seed = load('seed') ?? (Number(process.env.WORLD_SEED) || randomBytes(4).readUInt32LE())
  put('seed', seed)
  if (restartModel) {
    runtime.minds?.child?.kill()
    runtime.minds = null
  }
  const minds = (runtime.minds ??= new Minds())
  Object.setPrototypeOf(minds, Minds.prototype)
  const chronicle = (minds.archive = new Chronicle(db))
  if (process.env.GROQ_API_KEY && process.env.NPC_AI !== 'off') {
    const previous = minds.cloud
    minds.cloud = new CloudChat(db, process.env.GROQ_API_KEY)
    if (previous) Object.assign(minds.cloud, { last: previous.last, minute: previous.minute })
  }
  if (!minds.checkingChat) minds.refreshDialogue()
  function saveLife(f) {
    f.life.saved = Date.now()
    f.life.injury = f.dead ? 0 : Math.round(f.damage)
    if (f.ground !== -1 && !f.dead) {
      f.life.x = Math.round(f.x)
      f.life.y = f.y
    }
    put('life' + f.id, f.life)
  }
  const road = (runtime.road ??= new Battle(seed, {
    loadLife: (id) => load('life' + id),
    saveLife,
    buildings: load('buildings') || [],
    collected: load('collected') || {},
  }))
  Object.setPrototypeOf(road, Battle.prototype)
  Object.setPrototypeOf(road.map, Landscape.prototype)
  road.map.cache.clear()
  for (const f of road.fighters.values())
    if (f.bot) {
      const home = road.map.get(f.region)
      f.place = home.name
      const original = home.residents.find((n) => n.id === f.id)
      if (original) f.persona = personality(original, road.map)
    }
  // Existing live sessions keep their progress, with a valid fighter after a roster change.
  for (const s of sessions.values()) {
    if (playableId(s.p.fighter) !== s.p.fighter) {
      s.f.kind = s.p.fighter = 0
      s.f.attack = null
      s.f.combo = s.f.followTime = 0
      update(s)
    }
  }
  road.shots = road.shots.filter((s) => roster[s.kind] && s.art)
  road.store.saveLife = saveLife
  road.effects = chronicle.effects
  road.store.bossFell = (boss) =>
    chronicle.report(
      'boss/' + boss.id,
      boss.name + ' fell at ' + boss.place + '. The watch is checking the road for survivors.',
    )
  chronicle.changed = (news) => {
    road.effects = chronicle.effects
    broadcast({ t: 'chronicle', chapters: chronicle.chapters, events: chronicle.events, news })
  }
  runtime.landChanged ??= true
  let publicUrl = process.env.PUBLIC_ORIGIN || invite(Number(process.env.PORT || 4397))
  function world() {
    broadcast({ t: 'world', online: sessions.size, model: minds.dialogueLabel, publicUrl })
  }
  function refreshInvite() {
    if (process.env.PUBLIC_ORIGIN) return
    const port = server.address().port
    const { url, expired } = shareStatus(port)
    // Only renew an explicitly shared, still-running tunnel rejected by the provider.
    if (expired && !runtime.renewal && Date.now() >= (runtime.nextRenewal || 0)) {
      runtime.nextRenewal = Date.now() + 60000
      runtime.renewal = startShare(port)
        .catch((e) => console.error('Could not renew the public game link.', e.message))
        .finally(() => {
          runtime.renewal = null
        })
    }
    if (url === publicUrl) return
    publicUrl = url
    world()
  }
  function save(s) {
    if (s.dirty) {
      upsert.run(s.token, JSON.stringify(s.p), s.p.kos)
      s.dirty = false
    }
  }
  function flush() {
    db.exec('BEGIN')
    try {
      for (const s of sessions.values()) save(s)
      for (const f of road.fighters.values()) if (f.bot) saveLife(f)
      if (runtime.landChanged) {
        put('buildings', road.buildings)
        put('collected', road.collected)
        runtime.landChanged = false
      }
      db.exec('COMMIT')
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  function update(s) {
    s.dirty = true
    send(s.sock, { t: 'profile', p: s.p })
  }
  function changeLand() {
    runtime.landChanged = true
    for (const s of sessions.values()) s.section = null
  }
  const aliases = [
    'Wren',
    'Reed',
    'Flint',
    'Lark',
    'Moth',
    'Glade',
    'Fern',
    'Echo',
    'Ash',
    'Sable',
    'Pine',
    'Brook',
  ]
  function enter(sock, msg) {
    let token = typeof msg.token === 'string' && /^[0-9a-f]{48}$/.test(msg.token) ? msg.token : ''
    const extraTab = tokens.has(token)
    const record = token && !extraTab ? find.get(token) : null
    const id = ++runtime.serial
    if (!record) token = randomBytes(24).toString('hex')
    const name =
      aliases[(id - 1) % aliases.length] + (id > aliases.length ? String(Math.ceil(id / aliases.length)) : '')
    const p = record ? JSON.parse(record.data) : newProfile(name)
    const retired = p.fighter !== playableId(p.fighter)
    if (retired) p.fighter = 0
    p.uid ??= randomBytes(8).toString('hex')
    const s = {
      id,
      p,
      token,
      sock,
      dirty: !record || retired,
      chat: 0,
      change: 0,
      rank: 0,
      use: 0,
      live: msg.live === true,
      compact: msg.compact === 1,
    }
    sessions.set(id, s)
    tokens.add(token)
    s.f = road.add(id, p, () => runtime.api.update(s))
    s.f.moved = () => (s.dirty = true)
    save(s)
    send(sock, { t: 'hello', id, p, token, seed, extraTab, build: runtime.build })
    send(sock, { t: 'chronicle', chapters: chronicle.chapters, events: chronicle.events })
    if (!msg.live && record) note(s, 'Refresh once to enable live updates on this tab.')
    road.emit('arrive', s.id, p.name)
    world()
    return s
  }
  function note(s, msg) {
    if (msg) send(s.sock, { t: 'note', msg })
  }
  function endVisit(s) {
    const npc = s.visiting
    if (!npc) return
    npc.visitors?.delete(s.id)
    if (!npc.visitors?.size) npc.talking = 0
    s.visiting = null
  }
  function character(s, npc) {
    const card = detail(npc, s.p)
    const memory = chronicle.recall(npc, s.p)
    card.turns = memory.turns
    card.account = memory.account
    card.cloud = !!minds.cloud
    if (!s.live) card.thought = card.greeting
    return card
  }
  function chatError(s, m, msg) {
    send(s.sock, { t: 'talkError', id: m.id, request: m.request, msg })
  }
  async function talk(s, m) {
    const npc = road.fighters.get(m.id)
    if (!npc?.bot || npc.beast || npc.dead || !reachable(s.f, npc, 183))
      return chatError(s, m, 'Move closer to speak.')
    if (m.t === 'offer' && !offer(npc, s.p)) return note(s, 'Check the supplies in your bag.')
    if (m.t === 'offer')
      chronicle.report(
        'story/' + npc.id,
        npc.name +
          ' received supplies in ' +
          npc.place +
          ' and shared a story called “' +
          s.p.stories[npc.id].title +
          '”.',
      )
    if (s.visiting !== npc) endVisit(s)
    s.visiting = npc
    npc.visitors ??= new Set()
    npc.visitors.add(s.id)
    npc.talking = Infinity
    if (m.t === 'visit' || m.t === 'offer') {
      witness(s.p, npc)
      update(s)
      send(s.sock, {
        t: 'visit',
        npc: character(s, npc),
        model: minds.dialogueLabel,
        offered: m.t === 'offer',
      })
      return
    }
    const text =
      typeof m.text === 'string'
        ? m.text
            .replace(/[\u0000-\u001f\u007f]/g, ' ')
            .trim()
            .slice(0, 180)
        : ''
    s.pending ??= new Set()
    if (!text || s.pending.has(npc.id) || s.pending.size >= 3)
      return chatError(s, m, 'Give me a moment to answer.')
    if (minds.cloud && Date.now() - (s.spoke || 0) < 700)
      return chatError(s, m, 'Give me a moment to answer.')
    s.spoke = Date.now()
    s.pending.add(npc.id)
    try {
      const reply = await minds.reply(npc, s.p, text)
      if (road.fighters.get(npc.id) === npc) saveLife(npc)
      send(s.sock, { t: 'reply', request: m.request, npc: character(s, npc), ...reply })
    } finally {
      s.pending.delete(npc.id)
    }
  }
  function handle(s, m) {
    const now = Date.now()
    switch (m.t) {
      case 'preview': {
        if (now - (s.previewAt || 0) < 50) return
        s.previewAt = now
        const sequence = preview(m.kind, m.move, m.rival === true)
        if (sequence) send(s.sock, { t: 'preview', kind: m.kind, move: m.move, sequence })
        break
      }
      case 'atlas': {
        if (!Number.isSafeInteger(m.center) || Math.abs(m.center) > 1e7 || now - (s.lastAtlas || 0) < 150)
          return
        s.lastAtlas = now
        send(s.sock, mapView(road, m.center))
        break
      }
      case 'locate': {
        if (!Number.isSafeInteger(m.id) || now - (s.lastLocate || 0) < 450) return
        s.lastLocate = now
        const f = road.fighters.get(m.id)
        send(s.sock, {
          t: 'locate',
          id: m.id,
          x: f ? Math.round(f.x) : null,
          y: f ? Math.round(f.y) : null,
          name: f?.name,
        })
        break
      }
      case 'compact':
        s.compact = true
        s.sentTick = null
        break
      case 'i':
        if (
          Number.isSafeInteger(m.seq) &&
          m.seq > 0 &&
          Number.isInteger(m.mask) &&
          m.mask >= 0 &&
          m.mask <= inputMask
        ) {
          s.inputSeq = m.seq
          s.inputAt = road.age + 1
        }
        road.input(s.f, m.mask, m.flick)
        break
      case 'offer':
      case 'visit':
      case 'talk':
        talk(s, m).catch(() => chatError(s, m, 'Conversation interrupted. Please try again.'))
        break
      case 'farewell': {
        if (s.visiting?.id === m.id) endVisit(s)
        break
      }
      case 'take':
      case 'trade':
      case 'craft':
      case 'demolish': {
        if (now - s.use < 150) return
        s.use = now
        const fn = { take: gather, trade, craft, demolish }[m.t]
        const result = m.t === 'trade' ? trade(road, s.f, m.key, m.buy === true) : fn(road, s.f, m.key)
        if (result) {
          update(s)
          changeLand()
          note(s, result)
        }
        break
      }
      case 'claim': {
        const previous = s.p.ending
        if (claim(s.p, m.choice)) {
          if (!previous && s.p.ending) {
            chronicle.report(
              'ending/' + s.p.ending,
              s.p.ending === 'ring'
                ? 'The bell rang again. Families are speaking names they thought they had forgotten.'
                : 'One traveler chose to carry the missing memories. The storm above the pass has cleared.',
            )
            for (const f of road.fighters.values())
              if (f.bot && !f.beast)
                remember(
                  f.life,
                  s.p.name +
                    (s.p.ending === 'ring'
                      ? ' rang the bell and set the lost names free.'
                      : ' took the weight of every memory.'),
                )
          }
          update(s)
          save(s)
        }
        break
      }
      case 'chat': {
        if (typeof m.text !== 'string') return
        const text = m.text
          .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
          .trim()
          .slice(0, 140)
        if (!text) return
        if (now - s.chat < 600) return send(s.sock, { t: 'note', msg: 'Wait a moment before sending again.' })
        s.chat = now
        broadcast({ t: 'chat', id: s.id, text, name: s.p.name })
        break
      }
      case 'hero': {
        if (!Number.isInteger(m.kind) || !roster[m.kind]) return
        if (now - s.change < 120)
          return send(s.sock, { t: 'note', msg: 'Give it a moment, then equip again.' })
        const name = typeof m.name === 'string' ? m.name.trim() : ''
        if (!/^[\p{L}\p{N}_ -]{1,12}$/u.test(name))
          return send(s.sock, { t: 'note', msg: 'Use 1–12 letters, numbers, spaces, - or _.' })
        if (
          [...sessions.values()].some(
            (other) => other !== s && other.p.name.toLowerCase() === name.toLowerCase(),
          )
        )
          return send(s.sock, { t: 'note', msg: 'That name is already online.' })
        s.change = now
        s.f.name = s.p.name = name
        if (s.f.kind !== m.kind) {
          s.f.kind = s.p.fighter = m.kind
          s.f.attack = null
          s.f.followTime = s.f.combo = s.f.queue = s.f.pressed = 0
          road.shots = road.shots.filter((shot) => shot.owner !== s.id)
          road.emit('swap', s.id, Math.round(s.f.x), Math.round(s.f.y))
        }
        update(s)
        send(s.sock, { t: 'saved' })
        break
      }
      case 'trail': {
        const item = Number.isInteger(m.index) && trails[m.index]
        if (!item || s.p.level < item.level) return
        if (!s.p.owned.includes(m.index)) {
          if (s.p.coins < item.cost) return
          s.p.owned.push(m.index)
          s.p.coins -= item.cost
        }
        s.p.trail = m.index
        update(s)
        save(s)
        break
      }
      case 'leaders':
        if (now - s.rank < 300) return
        s.rank = now
        for (const other of sessions.values()) save(other)
        send(s.sock, {
          t: 'leaders',
          rows: best.all().map((row) => {
            const { name, level, kos, fighter } = JSON.parse(row.data)
            return { name, level, kos, fighter: playableId(fighter) }
          }),
        })
        break
    }
  }
  function upgrade(req, sock, head) {
    const origin = req.headers.origin
    if (
      req.url !== '/play' ||
      (process.env.PUBLIC_ORIGIN
        ? origin !== process.env.PUBLIC_ORIGIN
        : origin && origin !== 'http://' + req.headers.host && origin !== 'https://' + req.headers.host)
    ) {
      sock.destroy()
      return
    }
    ws.handleUpgrade(req, sock, head, (conn) => ws.emit('connection', conn))
  }
  function connect(sock) {
    let s = null,
      allowance = 160,
      last = Date.now()
    const timeout = setTimeout(() => {
      if (!s) sock.close()
    }, 6000)
    sock.alive = true
    sock.on('pong', () => (sock.alive = true))
    sock.on('error', () => sock.terminate())
    sock.on('message', (data, isBinary) => {
      const now = Date.now()
      allowance = Math.min(160, allowance + (now - last) * 0.09) - 1
      last = now
      if (allowance < 0 || isBinary) return sock.close(1008)
      let msg
      try {
        msg = JSON.parse(data.toString())
      } catch {
        return
      }
      if (!msg || typeof msg.t !== 'string') return
      if (!s) {
        if (msg.t === 'join') s = runtime.api.enter(sock, msg)
        return
      }
      runtime.api.handle(s, msg)
    })
    sock.on('close', () => {
      clearTimeout(timeout)
      if (!s) return
      runtime.api.leave(s)
    })
  }
  function leave(s) {
    endVisit(s)
    save(s)
    road.emit('left', s.id, s.p.name)
    road.remove(s.id)
    if (!road.humans.size) road.populate()
    sessions.delete(s.id)
    tokens.delete(s.token)
    world()
  }
  // One baseline per occupied region. Moving, rejoining, changing builds
  // or missing a send always forces a complete snapshot for that socket.
  let published = new Map()
  function stream() {
    const snap = road.snapshot()
    const viewers = new Map()
    for (const s of sessions.values()) {
      if (s.visiting && (s.visiting.dead || !reachable(s.f, s.visiting, 183))) endVisit(s)
      const i = indexOf(s.f.x)
      if (s.section !== i) {
        send(s.sock, nearbyChanges(road, i))
        s.section = i
      }
      let view = viewers.get(i)
      const last = published.get(i)
      if (!view) {
        const near = (x) => Math.abs(x - i * 1080) < 1800
        const frames = snap.frames.filter((f) => near(f[3]))
        const index = frameIndex(frames)
        const packet = {
          t: 'frame',
          tick: road.age,
          frames,
          events: snap.events.filter((e) => index.has(e[1]) || (e[0] === 'ko' && index.has(e[2]))),
          shots: snap.shots.filter((s) => near(s[2])),
        }
        view = { packet, index }
        viewers.set(i, view)
      }
      const compact =
        s.compact &&
        last &&
        s.sentTick === last.packet.tick &&
        s.sentSection === i &&
        Math.floor(road.age / 60) === Math.floor(s.sentTick / 60)
      const data = compact
        ? (view.short ??= JSON.stringify({
            ...view.packet,
            base: s.sentTick,
            frames: changes(view.packet.frames, last.index),
          }))
        : (view.full ??= JSON.stringify(view.packet))
      const body = s.live
        ? data.slice(0, -1) + ',"own":' + JSON.stringify(ownerState(s.f, s.inputSeq, s.inputAt)) + '}'
        : data
      if (send(s.sock, body)) {
        s.sentTick = road.age
        s.sentSection = i
      }
    }
    published = viewers
  }
  let prior = performance.now(),
    elapsed = 0,
    tick = 0
  function stepWorld() {
    const now = performance.now()
    elapsed += Math.min(0.15, (now - prior) / 1000)
    prior = now
    // A delayed timer can owe several physics steps. Only publish the newest
    // state, retaining all of their events for this snapshot.
    let publish = false
    while (elapsed >= step) {
      elapsed -= step
      if (!sessions.size) continue
      road.tick()
      if (++tick % 2 === 0) publish = true
    }
    if (publish) stream()
  }
  function routine() {
    for (const [id, until] of Object.entries(road.collected))
      if (until < Date.now()) {
        delete road.collected[id]
        changeLand()
      }
    minds.tick(road)
  }
  function ping() {
    for (const sock of ws.clients) {
      if (!sock.alive) sock.terminate()
      else {
        sock.alive = false
        sock.ping()
      }
    }
  }
  function shutdown() {
    flush()
    minds.child?.kill()
    db.close()
  }
  return {
    http,
    upgrade,
    connect,
    enter,
    update,
    handle,
    leave,
    step: stepWorld,
    routine,
    ping,
    flush,
    shutdown,
    refreshInvite,
    notify: broadcast,
  }
}
