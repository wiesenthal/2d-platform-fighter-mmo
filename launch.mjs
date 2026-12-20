import { execFile } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { createServer, connect } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'
import { startShare, stopShare } from './share.mjs'
const port = Number(process.env.PORT || 4397)
const url = 'http://127.0.0.1:' + port
async function up() {
  try {
    const res = await fetch(url + '/health', { signal: AbortSignal.timeout(1400) })
    return (await res.json()).game === '2D Platform Fighter MMO'
  } catch {
    return false
  }
}
if (process.argv.includes('--stop-share')) {
  stopShare(port)
  process.exit(0)
}
const already = await up()
if (!already) {
  process.env.HOST = '127.0.0.1'
  await import('./server.mjs')
  while (!(await up())) await wait(125)
}
console.log('Play on this Mac   ' + url)
if (process.argv.includes('--share')) await startShare(port)
if (process.argv.includes('--lan')) {
  const bind = Object.entries(networkInterfaces())
    .filter(([key]) => /^en[0-9]+$/.test(key))
    .flatMap(([, list]) => list)
    .find(
      (n) =>
        n.family === 'IPv4' &&
        !n.internal &&
        /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(n.address),
    )
  if (!bind) console.warn('No private Wi-Fi or Ethernet address found. This game is running locally.')
  else {
    const listener = createServer((peer) => {
      const game = connect({ host: '127.0.0.1', port })
      peer.on('error', () => game.destroy())
      game.on('error', () => peer.destroy())
      peer.on('close', () => game.destroy())
      game.on('close', () => peer.destroy())
      peer.pipe(game).pipe(peer)
    })
    listener.on('error', (e) => console.warn('Could not start LAN play.', e.message))
    listener.listen(port, bind.address, () => {
      console.log('Other players on this trusted network can join at http://' + bind.address + ':' + port)
      console.log('Leave this window open while sharing. Press Control-C to stop sharing.')
    })
    if (already)
      setInterval(async () => {
        if (!(await up())) process.exit(0)
      }, 5000).unref()
  }
}
if (process.env.OPEN_BROWSER !== '0') execFile('open', [url])
