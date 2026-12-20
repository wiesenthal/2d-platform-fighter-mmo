import { spawn, execFileSync } from 'node:child_process'
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  openSync,
  closeSync,
  rmSync,
  fstatSync,
  readSync,
  renameSync,
} from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

const data = new URL('./data/', import.meta.url)
const record = new URL('share.json', data)
const log = new URL('share.log', data)
const address = (port) => 'http://127.0.0.1:' + port
const hostPattern = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/
function current(port) {
  try {
    const share = JSON.parse(readFileSync(record, 'utf8'))
    if (!Number.isSafeInteger(share.pid) || share.pid <= 1 || share.port !== port) return
    process.kill(share.pid, 0)
    return share
  } catch {}
}

// A rejected quick tunnel can keep retrying for hours under the same PID.
export function expired(logs) {
  return logs.lastIndexOf('Unauthorized: Tunnel not found') > logs.lastIndexOf('Registered tunnel connection')
}
function recentLog() {
  let fd
  try {
    fd = openSync(log, 'r')
    const size = fstatSync(fd).size
    const text = Buffer.alloc(Math.min(size, 8192))
    readSync(fd, text, 0, text.length, size - text.length)
    return text.toString()
  } catch {
    return ''
  } finally {
    if (fd != null) closeSync(fd)
  }
}
export function shareStatus(port) {
  const share = current(port)
  if (!share || !hostPattern.test(share.url)) return { url: '', expired: false }
  const stale = expired(recentLog())
  return { url: stale ? '' : share.url, expired: stale }
}
export function invite(port) {
  return shareStatus(port).url
}
function closeTunnel(share) {
  const command = execFileSync('ps', ['-p', String(share.pid), '-o', 'command='], { encoding: 'utf8' }).trim()
  if (!/(^|\/)cloudflared tunnel /.test(command) || !command.endsWith('--url ' + address(share.port)))
    throw Error('The running process does not match this game tunnel.')
  if (current(share.port)?.pid !== share.pid) return false
  rmSync(record, { force: true })
  process.kill(share.pid, 'SIGTERM')
  return true
}
export function stopShare(port) {
  const share = current(port)
  if (!share) return console.log('No public game link is running.')
  if (closeTunnel(share)) console.log('Public sharing stopped. The local game is still running.')
}
async function healthy(url, port) {
  if (!hostPattern.test(url)) return false
  try {
    const probe = async (origin) => {
      const res = await fetch(origin + '/health', {
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(3200),
      })
      if (!res.ok) return
      return res.json()
    }
    const [local, remote] = await Promise.all([probe(address(port)), probe(url)])
    return (
      local?.game === '2D Platform Fighter MMO' &&
      remote?.game === local.game &&
      Number.isSafeInteger(local.build) &&
      remote.build === local.build
    )
  } catch {
    return false
  }
}
function launch(port) {
  const fd = openSync(log, 'w', 0o600)
  let child
  try {
    child = spawn(
      'cloudflared',
      ['tunnel', '--no-autoupdate', '--metrics', '127.0.0.1:0', '--url', address(port)],
      { detached: true, stdio: ['ignore', fd, fd] },
    )
  } finally {
    closeSync(fd)
  }
  child.on('error', () => console.error('Install cloudflared on the host Mac to create public links.'))
  if (!child.pid) return
  child.unref()
  const next = { pid: child.pid, port }
  writeFileSync(record, JSON.stringify(next), { mode: 0o600 })
  return next
}
export async function startShare(port) {
  mkdirSync(data, { recursive: true })
  let share = current(port)
  if (share && expired(recentLog())) {
    if (!closeTunnel(share)) return
    renameSync(log, new URL('expired-share-' + share.pid + '.log', data))
    share = null
  }
  const fresh = !share
  share ??= launch(port)
  if (!share) return
  // A lookup immediately after registration can cache a missing address for
  // a minute. Keep the tunnel alive through two DNS refreshes before giving up.
  const started = Date.now()
  const until = started + (share.url ? 12500 : 150000)
  let waiting = false
  while (Date.now() < until) {
    if (current(port)?.pid !== share.pid) return
    const logs = share.url ? recentLog() : readFileSync(log, 'utf8')
    if (expired(logs)) break
    const url =
      share.url ||
      (logs.includes('Registered tunnel connection') &&
        logs.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0])
    if (url && (await healthy(url, port))) {
      // Stop Sharing may have been used while the checks were in flight.
      if (current(port)?.pid !== share.pid || expired(recentLog())) return
      if (!share.url) writeFileSync(record, JSON.stringify({ ...share, url }), { mode: 0o600 })
      console.log('Anyone can join the live game at ' + url + '/')
      console.log('Keep this Mac awake. Open Stop Sharing.command to turn off the link.')
      return url
    }
    if (!waiting && Date.now() - started >= 35000) {
      console.log('Waiting for the new address to reach the game. The local game is available.')
      waiting = true
    }
    await wait(url ? 2000 : 500)
  }
  if (fresh && current(port)?.pid === share.pid) closeTunnel(share)
  console.error('Could not verify a public game link. Check data/share.log on the host Mac.')
}
