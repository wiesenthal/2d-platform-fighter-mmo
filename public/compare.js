import { roster } from './fighters.js'
import { moveRows } from './disciplines.js'
import { comparisonPlayer } from './stage.js'

const $ = (id) => document.getElementById(id)
const select = $('move'),
  slider = $('frame'),
  play = $('play'),
  boxes = $('boxes')
const counter = document.querySelector('output')
const labels = {
  special: 'Neutral B',
  held: 'Hold B',
  follow: 'B twice',
  side: 'Side + B',
  rise: 'Up + B',
  low: 'Down + B',
  attack: 'Jab string',
  grab: 'Grab and throw',
  tilt: 'Side tilt',
  upTilt: 'Up tilt',
  sweep: 'Down tilt',
  dashAttack: 'Dash attack',
  aerial: 'Neutral air',
  forwardAir: 'Forward air',
  backAir: 'Back air',
  upAir: 'Up air',
  dive: 'Down air',
  power: 'Side smash',
  upPower: 'Up smash',
  downPower: 'Down smash',
}
for (const [section, rows] of Object.entries(moveRows(roster[0]))) {
  const group = document.createElement('optgroup')
  group.label = section
  for (const [key, , , name] of rows)
    group.append(new Option(labels[name] + (section === 'Specials' ? '' : '  ·  ' + key), name))
  select.append(group)
}
const params = new URLSearchParams(location.search)
select.value = Object.hasOwn(labels, params.get('move')) ? params.get('move') : 'side'
boxes.checked = params.has('boxes')
const cards = roster.map((f) => {
  const el = document.createElement('article')
  el.style.setProperty('--tint', f.color)
  el.innerHTML =
    '<header><h2>' +
    f.name +
    '</h2><span class="damage">0%</span></header><canvas width="460" height="265"></canvas><div class="info"><strong></strong><p></p></div>'
  $('fighters').append(el)
  const canvas = el.querySelector('canvas')
  return {
    el,
    ctx: canvas.getContext('2d'),
    damage: el.querySelector('.damage'),
    rows: Object.values(moveRows(f)).flat(),
  }
})
let step = 0,
  size = 1,
  base = 0,
  anchor = 0,
  last = -1,
  request = 0,
  ready = false
let paused = params.has('frame') || matchMedia('(prefers-reduced-motion: reduce)').matches
const updateURL = () => {
  const q = new URLSearchParams({ move: select.value })
  if (boxes.checked) q.set('boxes', '1')
  if (paused) q.set('frame', String(step + 1))
  history.replaceState(null, '', '?' + q)
}
const draw = () => {
  if (!ready || last === step) return
  counter.value = step + 1 + ' / ' + size
  slider.value = step
  for (const card of cards) {
    const damage = card.render(step, boxes.checked)
    if (damage !== card.value) card.damage.textContent = damage + '%'
    card.value = damage
  }
  last = step
}
function reset() {
  anchor = performance.now()
  base = step
  play.textContent = paused ? 'Play' : 'Pause'
  last = -1
  draw()
}
async function loadMove(i = 0) {
  const token = ++request
  const name = select.value
  ready = false
  $('status').textContent = 'Loading moves…'
  try {
    const version = new URL(import.meta.url).search
    const r = await fetch('/moves-' + name + '.json' + version)
    if (!r.ok) throw Error(r.status)
    const clips = await r.json()
    if (request !== token) return
    size = Math.max(...clips.map((s) => s.length))
    slider.max = size - 1
    step = Math.min(size - 1, Math.max(0, i))
    cards.forEach((card, k) => {
      const [, title, hint] = card.rows.find((row) => row[3] === name)
      card.el.querySelector('strong').textContent = title
      card.el.querySelector('p').textContent = hint
      card.el.querySelector('canvas').setAttribute('aria-label', roster[k].name + ' · ' + title)
      card.render = comparisonPlayer(card.ctx, clips[k], name, k)
    })
    ready = true
    reset()
    updateURL()
    $('status').textContent = ''
  } catch (e) {
    if (request === token)
      $('status').textContent = 'Could not load this comparison. Choose another move or refresh.'
  }
}
function animate(now) {
  if (ready && !paused && !document.hidden) {
    const i = base + Math.floor((now - anchor) * 0.06 * Number($('speed').value))
    step = Math.max(0, Math.min(size - 1, i % (size + 9)))
    draw()
  }
  requestAnimationFrame(animate)
}
select.onchange = () => {
  loadMove()
  select.blur()
}
boxes.onchange = () => {
  last = -1
  draw()
  updateURL()
}
$('speed').onchange = reset
play.onclick = () => {
  paused = !paused
  reset()
  updateURL()
}
slider.oninput = () => {
  paused = true
  step = Number(slider.value)
  reset()
}
slider.onchange = updateURL
window.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.target.closest('select,input')) return
  if (e.code === 'Space' && e.target.closest('button')) return
  if (e.code === 'Space') {
    e.preventDefault()
    play.click()
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    paused = true
    step = Math.max(0, Math.min(size - 1, step + (e.key === 'ArrowRight' ? 1 : -1)))
    reset()
    updateURL()
  }
})
loadMove(Math.trunc(Number(params.get('frame')) || 1) - 1)
requestAnimationFrame(animate)
