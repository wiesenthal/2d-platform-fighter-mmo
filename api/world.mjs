import { Sandbox } from '@vercel/sandbox'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const name = 'shared-world'
const root = '/vercel/sandbox'
const port = 4397
const minute = 60000
let bundle, inflight
const origin = () => 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL

// Publish the revision marker last. Simultaneous arrivals can stage the same
// release, but only one process ever owns the port or writes a world save.
const install = `
const fs = require('node:fs'), z = require('node:zlib')
const incoming = process.argv[1]
const { build, files } = JSON.parse(z.gunzipSync(fs.readFileSync(incoming)))
fs.unlinkSync(incoming)
fs.mkdirSync('public/art', { recursive: true })
fs.mkdirSync('data', { recursive: true })
const current = Number(fs.existsSync('release') && fs.readFileSync('release','utf8'))
if (current < build) {
  for (const [path, source] of Object.entries(files)) {
    fs.mkdirSync(require('node:path').dirname(path), { recursive: true })
    fs.writeFileSync(path+'.next', source)
    fs.renameSync(path+'.next', path)
  }
  fs.writeFileSync('release.next', String(build))
  fs.renameSync('release.next', 'release')
}
`
async function health(url) {
  try {
    const res = await fetch(url + '/health', { signal: AbortSignal.timeout(2000), cache: 'no-store' })
    if (res.ok) return await res.json()
  } catch {}
}
async function ready() {
  bundle ??= readFileSync('world-host.gz')
  const release = JSON.parse(gunzipSync(bundle)).build
  const vm = await Sandbox.getOrCreate({
    name,
    persistent: true,
    resume: true,
    ports: [port],
    region: 'sfo1',
    resources: { vcpus: 1 },
    timeout: 7 * minute,
    snapshotExpiration: 0,
    keepLastSnapshots: { count: 2, expiration: 0, deleteEvicted: true },
  })
  const url = vm.domain(port)
  const remaining = vm.expiresAt?.getTime() - Date.now()
  if (remaining < 3 * minute) {
    // The plan caps a single session. On expiry, reconnect and resume this same save.
    await vm.extendTimeout(4 * minute).catch(() => {})
  }
  let status = await health(url)
  if (!status || status.build < release) {
    await vm.runCommand('mkdir', ['-p', root])
    const path = root + '/' + randomUUID() + '.gz'
    await vm.writeFiles([{ path, content: bundle }])
    const result = await vm.runCommand({
      cwd: root,
      cmd: 'flock',
      args: ['.install', 'node', '-e', install, path],
    })
    if (result.exitCode !== 0) throw new Error('world files')
    if (!status) {
      await vm.runCommand({
        cwd: root,
        cmd: 'flock',
        args: ['-n', '.running', 'node', 'server.mjs'],
        detached: true,
        env: {
          HOST: '0.0.0.0',
          PORT: String(port),
          PUBLIC_ORIGIN: origin(),
          WORLD_SEED: process.env.WORLD_SEED || '298174',
          DATA_FILE: root + '/data/world.sqlite',
          GROQ_API_KEY: process.env.GROQ_API_KEY || '',
        },
      })
    }
    for (let n = 0; n < 16; n++) {
      await delay(250)
      status = await health(url)
      if (status?.build >= release) break
    }
  }
  if (!status || status.build < release) throw new Error('world startup')
  return { socket: url.replace(/^https:/, 'wss:') + '/play', build: status.build }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  const json = (status, value) => {
    res.statusCode = status
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(value))
  }
  if (process.env.VERCEL_ENV !== 'production' || !process.env.VERCEL_PROJECT_PRODUCTION_URL)
    return json(403, { error: 'Only production serves the shared world.' })
  try {
    if (req.method === 'GET') {
      const vm = await Sandbox.get({ name, resume: false }).catch(() => null)
      const status = vm?.status === 'running' && (await health(vm.domain(port)))
      return json(200, status || { game: '2D Platform Fighter MMO', online: 0, state: 'sleeping' })
    }
    if (req.method !== 'POST' || req.headers.origin !== origin())
      return json(403, { error: 'Open the public game link.' })
    inflight ??= ready().finally(() => {
      inflight = null
    })
    return json(200, await inflight)
  } catch (e) {
    console.error('World unavailable', e.name, e.statusCode || e.code || '')
    return json(503, { error: 'Reconnecting to the saved world.' })
  }
}
