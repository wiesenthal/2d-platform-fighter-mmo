// Only the client goes to the CDN. Package the host code separately so the
// game VM can start offline, without a Git checkout or an npm install.
import { readFileSync, readdirSync, mkdirSync, writeFileSync, cpSync, rmSync } from 'node:fs'
import { basename, extname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { clips, preview } from '../preview.mjs'
import { roster } from '../public/fighters.js'
const build = Date.now()
const files = {}
const read = (path) => readFileSync(path, 'utf8')
for (const name of readdirSync('.')) {
  if (/^[\w-]+\.mjs$/.test(name) && name !== 'launch.mjs') files[name] = read(name)
}
files['package.json'] = '{"type":"module"}'
for (const name of readdirSync('node_modules/ws', { recursive: true })) {
  if (/\.(js|mjs|json)$/.test(name)) files['node_modules/ws/' + name] = read('node_modules/ws/' + name)
}
rmSync('dist', { force: true, recursive: true })
mkdirSync('dist/art', { recursive: true })
cpSync('public/fonts', 'dist/fonts', { recursive: true })
const revisions = {}
for (const dir of ['art', 'delivery']) {
  for (const file of readdirSync('public/' + dir)) {
    if (!file.endsWith('.webp')) continue
    const data = readFileSync('public/' + dir + '/' + file)
    writeFileSync('dist/art/' + file, data)
    revisions[basename(file, extname(file))] = createHash('sha256').update(data).digest('hex').slice(0, 12)
  }
}
for (const name of readdirSync('public')) {
  if (!/^[\w-]+\.(js|html|css|svg)$/.test(name)) continue
  let code = read('public/' + name)
  if (name.endsWith('.js')) {
    files['public/' + name] = code
    code = code.replace(/(from\s+['"]\.\/[\w-]+\.js)(['"])/g, '$1?build=' + build + '$2')
  }
  if (name === 'stage.js')
    code = code
      .replace('/* sprite revisions */ {}', JSON.stringify(revisions))
      .replace("name + '.' + ext + '?v='", "name + '.webp?v='")
      .replace('spriteVersions[name] >= spriteVersions[source]', '!!spriteVersions[name]')
      .replace('spriteVersions.arrival >= spriteVersions[name]', '!!spriteVersions.arrival')
  if (name === 'compare.html') code = code.replace('/compare.js"', '/compare.js?build=' + build + '"')
  if (name === 'index.html')
    code = code
      .replace('<head>', '<head>\n<meta name="world" content="/api/world">')
      .replace(/(\/[\w-]+\.js)"/g, '$1?build=' + build + '"')
  if (name === 'index.html' || name === 'style.css')
    code = code.replace(/\/art\/([\w-]+)\.(png|webp)/g, (_, key) => {
      if (!revisions[key]) throw new Error('Missing sprite ' + key)
      return '/art/' + key + '.webp?v=' + revisions[key]
    })
  writeFileSync('dist/' + name, code)
}
for (const move of clips) {
  const rows = roster.map((_, i) => preview(i, move, true))
  writeFileSync('dist/moves-' + move + '.json', JSON.stringify(rows))
}
writeFileSync('dist/version.json', JSON.stringify({ build }))
writeFileSync('world-host.gz', gzipSync(JSON.stringify({ build, files })))
