export function inviteLink(publicUrl, origin, position) {
  const url = new URL(publicUrl || origin)
  const host = url.hostname
  if (/^(localhost|127\..*|0\.0\.0\.0|\[::1\])$/.test(host)) return { url: '', scope: 'local' }
  if (position) {
    url.searchParams.set('meet', Math.round(position.x))
    url.searchParams.set('y', Math.round(position.y))
  }
  const lan = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host) || host.endsWith('.local')
  return { url: url.href, scope: lan ? 'lan' : 'online' }
}

export const inviteMessage = {
  online: 'Anyone with this link can join. No account needed.',
  lan: 'Friends on your local network can join with this link.',
  local: 'For a public link, open Share Online.command on the host Mac.',
}
