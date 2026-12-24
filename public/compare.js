import { timberTurn, timberFrontEnd, timberBackStart } from './redwood.js'
import { turningBlade, frontEnd, backStart } from './greatblade.js'
import { airFrames, groundedFrames } from './commands.js'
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
  pummel: 'Pummel',
  throwForward: 'Forward throw',
  throwBack: 'Back throw',
  throwUp: 'Up throw',
  throwDown: 'Down throw',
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
const categories = {
  Featured: ['tilt', 'side', 'special', 'held', 'rise', 'low'],
  ...Object.fromEntries(
    Object.entries(moveRows(roster[0])).map(([group, rows]) => [group, rows.map((r) => r[3])]),
  ),
}
categories.Air.push('rise')
categories.Throws.unshift('grab')
const byFighter = document.createElement('optgroup')
byFighter.label = 'One fighter'
roster.forEach((f, i) => byFighter.append(new Option(f.name, 'fighter-' + i)))
select.prepend(byFighter)
const params = new URLSearchParams(location.search)
let group = Object.hasOwn(categories, params.get('group')) ? params.get('group') : 'Featured'
for (const key of Object.keys(categories)) {
  const tab = document.createElement('button')
  tab.textContent = key
  tab.onclick = () => {
    group = key
    loadMove()
  }
  $('groups').append(tab)
}
select.value = Object.hasOwn(labels, params.get('move')) ? params.get('move') : 'side'
if (params.has('fighter') && roster.some((_, i) => String(i) === params.get('fighter')))
  select.value = 'fighter-' + params.get('fighter')
const focusIndex = () => (select.value.startsWith('fighter-') ? Number(select.value.slice(8)) : -1)
boxes.checked = params.has('boxes')
const cards = roster.map((f) => {
  const el = document.createElement('article')
  el.style.setProperty('--tint', f.color)
  el.innerHTML =
    '<header><h2>' +
    f.name +
    '</h2><span class="damage">0%</span></header><canvas width="460" height="265"></canvas><div class="info"><span class="phase" hidden></span><strong></strong><p></p><p class="frames" hidden></p></div>'
  $('fighters').append(el)
  const canvas = el.querySelector('canvas')
  return {
    el,
    ctx: canvas.getContext('2d'),
    damage: el.querySelector('.damage'),
    phase: el.querySelector('.phase'),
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
  const q = new URLSearchParams(focusIndex() < 0 ? { move: select.value } : { fighter: focusIndex() })
  if (focusIndex() >= 0 && group !== 'Featured') q.set('group', group)
  if (boxes.checked) q.set('boxes', '1')
  if (paused) q.set('frame', String(step + 1))
  history.replaceState(null, '', '?' + q)
}
const draw = () => {
  if (!ready || last === step) return
  counter.value = step + 1 + ' / ' + size
  slider.value = step
  for (const card of cards) {
    if (card.el.hidden) continue
    const damage = card.render(step, boxes.checked)
    if (damage !== card.value) card.damage.textContent = damage + '%'
    card.value = damage
    if (card.timing) {
      const [row, , , remaining, landing] = card.clip[Math.min(step, card.clip.length - 1)]
      const age = row[25]?.[1]
      const [wind, active] = card.timing
      const state =
        row[6] === 'charge'
          ? 'Charging'
          : landing
            ? 'Landing'
            : !remaining
              ? 'Ready'
              : age == null
                ? 'Recovery'
                : card.turn?.(age)
                  ? 'Turning'
                  : age < wind
                    ? 'Windup'
                    : age < wind + active
                      ? 'Active'
                      : 'Recovery'
      const label = state + (landing || state === 'Recovery' ? ' ' + remaining + 'f' : '')
      if (card.phase.textContent !== label) {
        card.phase.textContent = label
        card.phase.dataset.state = state
      }
    }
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
    const focus = focusIndex()
    const solo = focus >= 0
    const focusMoves = categories[group]
    $('groups').hidden = !solo
    for (const tab of $('groups').children)
      tab.setAttribute('aria-pressed', String(group === tab.textContent))
    const get = async (move) => {
      const r = await fetch('/moves-' + move + '.json' + version)
      if (!r.ok) throw Error(r.status)
      return r.json()
    }
    const clips = solo
      ? await Promise.all(focusMoves.map(async (move) => (await get(move))[focus]))
      : await get(name)
    if (request !== token) return
    size = Math.max(...clips.map((s) => s.length))
    slider.max = size - 1
    step = Math.min(size - 1, Math.max(0, i))
    const headline = solo ? roster[focus].name + ' moves' : labels[name] + ' · All fighters'
    document.querySelector('h1').textContent = headline
    document.title = headline + ' · 2D Platform Fighter MMO'
    $('fighters').classList.toggle('solo', solo)
    $('fighters').setAttribute('aria-label', headline)
    cards.forEach((card, k) => {
      card.el.hidden = !clips[k]
      if (card.el.hidden) return
      const kind = solo ? focus : k,
        move = solo ? focusMoves[k] : name
      const [input, title, hint] = cards[kind].rows.find((row) => row[3] === move)
      card.el.style.setProperty('--tint', roster[kind].color)
      card.el.querySelector('h2').textContent = solo
        ? group === 'Throws'
          ? labels[move] + ' · ' + input
          : labels[move] +
            (group === 'Featured' || group === 'Specials' || move === 'rise'
              ? move === 'tilt'
                ? ' · ← / → J'
                : ''
              : ' · ' + input)
        : roster[kind].name
      const heading = card.el.querySelector('h2')
      const text = heading.textContent
      const jump = document.createElement('button')
      jump.type = 'button'
      jump.textContent = text
      jump.title = solo ? 'Compare this move across all fighters' : 'See ' + roster[kind].name + '’s moves'
      jump.setAttribute('aria-label', text + ' · ' + jump.title)
      jump.onclick = () => {
        if (!solo)
          group =
            Object.keys(categories).find((key) => key !== 'Featured' && categories[key].includes(move)) ||
            'Featured'
        select.value = solo ? move : 'fighter-' + kind
        loadMove(paused ? step : 0)
      }
      heading.replaceChildren(jump)
      card.el.querySelector('strong').textContent = title
      card.el.querySelector('p').textContent = hint
      const timing = airFrames[kind][move] ?? groundedFrames[kind][move]
      card.turn = move === 'downPower' ? (kind === 1 ? turningBlade : kind === 4 ? timberTurn : null) : null
      card.timing = timing
      card.clip = clips[k]
      const details = card.el.querySelector('.frames')
      details.hidden = card.phase.hidden = !timing
      if (timing) {
        const [wind, active, recover, land] = timing
        details.textContent =
          'Hit ' +
          wind +
          '–' +
          (card.turn
            ? (kind === 4 ? timberFrontEnd + ', ' + timberBackStart : frontEnd + ', ' + backStart) + '–'
            : '') +
          (wind + active - 1) +
          '  ·  Total ' +
          (wind + active + recover) +
          'f' +
          (land ? '  ·  Landing ' + land + 'f' : '')
      }
      card.el.querySelector('canvas').setAttribute('aria-label', roster[kind].name + ' · ' + title)
      card.render = comparisonPlayer(
        card.ctx,
        clips[k],
        move.startsWith('throw') || move === 'pummel' ? 'grab' : move,
        kind,
      )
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
