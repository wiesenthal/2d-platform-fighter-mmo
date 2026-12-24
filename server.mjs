import { fileURLToPath } from 'node:url'
import { watch, readdirSync, statSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import { networkInterfaces } from 'node:os'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const check = promisify(execFile)

const root = new URL('./', import.meta.url)
const server = createServer((req, res) => runtime.api.http(req, res))
const ws = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
const runtime = { server, ws, build: 0 }
const cloud = !!process.env.PUBLIC_ORIGIN
const release = () => Number(readFileSync('release', 'utf8'))
registerHooks({
  resolve(specifier, context, next) {
    const result = next(specifier, context)
    if (
      specifier.startsWith('./') &&
      result.url.startsWith(root.href) &&
      context.parentURL?.startsWith(root.href)
    ) {
      const version = new URL(context.parentURL).searchParams.get('build')
      if (version) return { ...result, url: result.url + '?build=' + version }
    }
    return result
  },
})

async function deploy(files) {
  const build = cloud ? release() : Date.now()
  const client = files.some((f) => f.startsWith('public/'))
  const backend = files.some(
    (f) =>
      !f.startsWith('public/') ||
      f === 'public/world.js' ||
      f === 'public/fighters.js' ||
      f === 'public/commands.js' ||
      f === 'public/snapshots.js' ||
      f === 'public/attacks.js' ||
      f === 'public/throws.js' ||
      f === 'public/motion.js' ||
      f === 'public/lizard.js' ||
      f === 'public/greatblade.js' ||
      f === 'public/redwood.js' ||
      f === 'public/grips.js' ||
      f === 'public/styles.js' ||
      f === 'public/strikes.js' ||
      f === 'public/disciplines.js' ||
      f === 'public/weapons.js' ||
      f === 'public/movement.js',
  )
  if (client) {
    await Promise.all(
      files
        .filter((f) => f.endsWith('.js'))
        .map((f) => check(process.execPath, ['--check', fileURLToPath(new URL(f, root))])),
    )
  }
  if (backend) {
    const { install } = await import('./game.mjs?build=' + build)
    const api = install(runtime, files.includes('Residents.swift'))
    runtime.api = api
  }
  runtime.build = build
  runtime.api.notify({ t: 'build', build, client, files })
}
await deploy(['game.mjs'])
server.on('upgrade', (req, sock, head) => runtime.api.upgrade(req, sock, head))
ws.on('connection', (sock) => runtime.api.connect(sock))
for (const [name, ms] of Object.entries({
  step: 8,
  routine: 1100,
  flush: 2500,
  refreshInvite: 4000,
  ping: 20000,
}))
  setInterval(() => runtime.api[name](), ms)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    runtime.api.shutdown()
    process.exit(0)
  })

let timer,
  pending = new Set(),
  chain = Promise.resolve()
// File providers can signal attribute changes without writing a single byte.
// Suppress those events before checking code or replacing a connected game.
function version(path) {
  const info = statSync(new URL(path, root), { bigint: true, throwIfNoEntry: false })
  return info ? [info.ino, info.size, info.mtimeNs].join('/') : ''
}
const source = (file) =>
  /^[\w-]+\.(js|mjs|css|html|webp|png|swift|svg)$/.test(file) &&
  !['server.mjs', 'launch.mjs', 'live.js'].includes(file)
if (cloud) {
  setInterval(() => {
    if (release() <= runtime.build) return
    chain = chain
      .then(() => deploy(['game.mjs', 'public/client.js', 'public/index.html', 'public/style.css']))
      .catch((error) => console.error('Kept previous world.', error.message))
  }, 1000)
}
for (const prefix of cloud ? [] : ['', 'public/', 'public/art/']) {
  const dir = new URL(prefix || './', root)
  const stamps = new Map(
    readdirSync(dir)
      .filter(source)
      .map((file) => [file, version(prefix + file)]),
  )
  watch(dir, (_, file) => {
    if (!file || !source(file)) return
    const next = version(prefix + file)
    if (stamps.get(file) === next) return
    stamps.set(file, next)
    pending.add(prefix + file)
    clearTimeout(timer)
    timer = setTimeout(() => {
      const changes = [...pending]
      pending.clear()
      chain = chain
        .then(() => deploy(changes))
        .catch((err) => console.error('Kept previous build.', err.message))
    }, 130)
  })
}
const host = process.env.HOST || '127.0.0.1'
server.listen(Number(process.env.PORT || 4397), host, () => {
  runtime.api.refreshInvite()
  const port = server.address().port
  console.log('2D Platform Fighter MMO  http://127.0.0.1:' + port)
  if (host === '0.0.0.0')
    for (const list of Object.values(networkInterfaces()))
      for (const net of list)
        if (net.family === 'IPv4' && !net.internal) console.log('LAN  http://' + net.address + ':' + port)
})
