let latest = 0,
  retire = null,
  current
let queue = Promise.resolve()
function update({ build, client = true, files = [] }) {
  if (!build || latest >= build) return
  latest = build
  queue = queue
    .then(async () => {
      const suffix = '?build=' + build
      const html = files.includes('public/index.html')
      const art = files.some((path) => path.startsWith('public/art/'))
      if (html || art || files.includes('public/style.css')) {
        const old = document.querySelector('link[rel=stylesheet]')
        const css = old.cloneNode()
        css.href = '/style.css' + suffix
        css.onload = () => old.remove()
        document.head.append(css)
      }
      if (!retire || (client && files.some((path) => !path.endsWith('.css')))) {
        const next = await import('./client.js' + suffix)
        const markup = html
          ? new DOMParser()
              .parseFromString(await (await fetch('/' + suffix)).text(), 'text/html')
              .getElementById('game')
          : null
        const saved = retire?.()
        if (markup) {
          markup.querySelector('#field').replaceWith(document.getElementById('field'))
          document.getElementById('game').replaceWith(markup)
        }
        try {
          retire = next.mount(saved, update)
          current = next
        } catch (error) {
          if (current) retire = current.mount(saved, update)
          throw error
        }
      }
      document.documentElement.dataset.build = build
    })
    .catch((error) => console.error('Could not apply game update', error))
}
update({ build: Number(new URL(import.meta.url).searchParams.get('build')) || Date.now() })
