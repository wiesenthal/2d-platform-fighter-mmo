import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { expired } from '../share.mjs'
import { inviteLink } from '../public/invite.js'
const ok = 'Registered tunnel connection'
const gone = 'Register tunnel error from server side error="Unauthorized: Tunnel not found"'
const link = 'https://example-invite.trycloudflare.com'
const port = 4397
test('invites use the verified address, share positions only on request and never copy loopback', () => {
  const host = 'http://127.0.0.1:4397'
  assert.deepEqual(inviteLink(link, host), { url: link + '/', scope: 'online' })
  assert.equal(inviteLink(link, host, { x: -142.4, y: -267 }).url, link + '/?meet=-142&y=-267')
  for (const addr of [host, 'http://localhost:4397', 'http://[::1]:4397'])
    assert.deepEqual(inviteLink('', addr), { url: '', scope: 'local' })
  assert.equal(inviteLink('', 'http://192.168.1.5:4397').scope, 'lan')
  assert.equal(inviteLink('', 'https://world.example').url, 'https://world.example/')
})
test('the newest registration overrides old success or rejection in the tunnel log', () => {
  assert(!expired(ok + '\nconnection reset'))
  assert(expired(ok + '\n' + gone + '\nRetrying'))
  assert(!expired(gone + '\n' + ok))
  assert(!expired('temporary DNS failure'))
})
async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'fighter-share-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const script = join(dir, 'share.mjs')
  copyFileSync(new URL('../share.mjs', import.meta.url), script)
  const mod = await import(pathToFileURL(script))
  mkdirSync(join(dir, 'data'))
  const record = join(dir, 'data/share.json'),
    log = join(dir, 'data/share.log')
  writeFileSync(record, JSON.stringify({ pid: process.pid, port, url: link }))
  writeFileSync(log, ok)
  return { mod, record, log }
}
test('the map omits a permanently rejected tunnel even if the process stayed alive', async (t) => {
  const { mod, log, record } = await fixture(t)
  assert.equal(mod.invite(port), link)
  writeFileSync(log, ok + '\n' + 'x'.repeat(18000) + '\n' + gone)
  assert.deepEqual(mod.shareStatus(port), { expired: true, url: '' })
  assert.equal(mod.invite(port + 1), '')
  rmSync(record)
  assert.deepEqual(mod.shareStatus(port), { expired: false, url: '' })
})
test('the launcher verifies the same public and local game before returning a link', async (t) => {
  const { mod, record } = await fixture(t)
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests.push(url)
    return Response.json({ game: '2D Platform Fighter MMO', build: 730 })
  })
  assert.equal(await mod.startShare(port), link)
  assert.deepEqual(requests.sort(), ['http://127.0.0.1:4397/health', link + '/health'])
  assert.equal(JSON.parse(readFileSync(record)).pid, process.pid)
})
test('disabling sharing during a public check does not re-enable it', async (t) => {
  const { mod, record } = await fixture(t)
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.startsWith('https:')) rmSync(record)
    return Response.json({ game: '2D Platform Fighter MMO', build: 730 })
  })
  assert.equal(await mod.startShare(port), undefined)
  assert(!existsSync(record))
})
