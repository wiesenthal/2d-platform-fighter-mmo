import { width, limit, indexOf, distance, elevation, levelName, peoples, names } from './world.js'
import { mapFigure, drawTerrain } from './stage.js'

const $ = (id) => document.getElementById(id)
const gold = '#ffda71',
  mint = '#80ffe1',
  danger = '#ffa098'
const color = (p, id) => (p.key === id ? gold : p.key > 0 ? mint : p.skin >= 10 ? danger : '#ffefdf')
const label = (n) =>
  ({ shop: 'Shop', forge: 'Forge', chest: 'Chest', herb: 'Herbs' })[n.type] || names[n.type]

export function openMap(stage, send, mark, previous) {
  let center = previous?.center ?? stage.fighters.get(stage.id).x
  let centerY = previous?.centerY ?? 435
  let view = previous?.view ?? 'all'
  let zoom = previous?.zoom ?? 1
  let filter = previous?.filter ?? 'near'
  let selected = previous?.selected
  let data,
    drag,
    hit = [],
    visible = [],
    players = []
  const id = stage.id
  const canvas = $('preview')
  const ctx = canvas.getContext('2d')
  let W, H, scale, yScale, yOrigin
  function size() {
    const unit = Math.max(0.79, parseFloat(getComputedStyle(document.documentElement).fontSize))
    W = Math.round(canvas.clientWidth / unit)
    H = Math.round(canvas.clientHeight / unit)
    const dpr = Math.min(devicePixelRatio, 2)
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
    ctx.imageSmoothingEnabled = true
  }
  const me = () => stage.fighters.get(id)
  const X = (x) => W / 2 + (x - center) * scale
  const Y = (y) => yOrigin + y * yScale
  const inside = (x) => Math.abs(X(x) - W / 2) <= W / 2
  const locate = (x) => send({ t: 'atlas', center: indexOf(x) })
  const onMap = (p) => inside(p.x) && Y(p.y) > 35 && Y(p.y) < H - 13
  const range = (p) => distance(p.x - me().x) + '  ' + elevation(p.y - me().y)
  function pan(x, y = centerY, mode = null) {
    if (!drag && selected && (x !== selected.x || y !== selected.y)) selected = null
    const old = indexOf(center)
    center = limit(x, -1e10, 1e10)
    centerY = limit(y, -395, 1340)
    view = mode ?? (view === 'all' && centerY === 435 ? 'all' : '')
    if (indexOf(center) !== old) locate(center)
    draw()
  }
  function magnify(amount) {
    zoom = limit(zoom + amount, 0.5, 2.25)
    view = ''
    draw()
  }
  function focus(p) {
    selected = p
    pan(p.x, p.y)
  }
  function draw() {
    if (!canvas.isConnected || !me() || !W || !H) return
    scale = 0.315 * zoom
    yScale = Math.max(0.072, (H - 102) / 1850) * Math.max(1, zoom)
    yOrigin = H / 2 + 28 - centerY * yScale
    for (const b of document.querySelectorAll('[data-height]'))
      b.setAttribute('aria-pressed', String(b.dataset.height === view))
    const regions = stage.map.nearby(center, Math.ceil(W / (2 * width * scale)) + 1)
    const here = stage.map.at(center)
    const available = data && Math.abs(data.center - here.i) < 3
    const buildings = available ? data.buildings : stage.buildings
    const collected = available ? new Set(data.collected) : stage.collected
    const people = new Map()
    for (const region of regions)
      for (const f of region.residents)
        people.set(f.id, {
          key: f.id,
          name: f.name,
          level: f.level,
          role: f.boss ? 'Boss' : f.beast ? 'Spirit' : peoples[f.role][0],
          x: f.home,
          y: f.homeY,
          skin: f.skin,
          kind: f.kind,
          home: true,
        })
    for (const f of data?.people || []) people.set(f.key, f)
    for (const f of stage.fighters.values()) {
      const old = people.get(f.key)
      people.set(f.key, { ...old, ...f, home: false, role: old?.role ?? (f.key > 0 ? 'Player' : 'Resident') })
    }
    players = [...people.values()].filter((f) => f.key > 0).sort((a, b) => a.key - b.key)
    visible = [...people.values()]
      .filter((f) => !f.dead && onMap(f))
      .sort(
        (a, b) =>
          Number(b.key === id) - Number(a.key === id) ||
          Number(b.key > 0) - Number(a.key > 0) ||
          a.key - b.key,
      )
    if (selected?.key && people.has(selected.key)) selected = people.get(selected.key)
    if (selected?.key > 0 && !people.has(selected.key)) selected = null
    const places = regions
      .flatMap((s) => [
        {
          name: s.name,
          x: s.i * width,
          y: s.y,
          role: s.town ? 'Town' : s.boss ? 'Boss territory' : s.i === 0 ? 'Shrine' : 'Road',
        },
        ...s.nodes.filter((n) => !collected.has(n.id)).map((n) => ({ ...n, name: label(n), role: s.name })),
      ])
      .concat(buildings.map((n) => ({ ...n, name: label(n), role: n.by })))
      .filter((n) => inside(n.x))
    $('mapArea').textContent = here.name
    $('mapPosition').textContent =
      distance(center) + (view === 'all' ? '' : '  ' + elevation(centerY - here.y))
    $('mapZoom').textContent = Math.round(zoom * 100) + '%'
    $('mapMinus').disabled = zoom <= 0.5
    $('mapPlus').disabled = zoom >= 2.25
    $('mapPlayers').textContent = 'Players · ' + players.length
    $('mapNear').textContent = 'In view · ' + visible.length
    canvas.className =
      centerY < 95 ? 'above' : centerY > 760 ? 'below' : ['shrine', 'falls', 'peak'][here.biome]
    ctx.clearRect(0, 0, W, H)
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#150e29cf')
    grad.addColorStop(0.36, '#25163177')
    grad.addColorStop(1, '#170f2599')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    const depth = ctx.createLinearGradient(0, Y(-500), 0, Y(1420))
    depth.addColorStop(0, '#418bb690')
    depth.addColorStop(0.35, '#7b4d7300')
    depth.addColorStop(0.56, '#5b293300')
    depth.addColorStop(0.67, '#182247b9')
    depth.addColorStop(1, '#14689c8a')
    ctx.fillStyle = depth
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(W / 2 - center * scale, yOrigin)
    ctx.scale(scale, yScale)
    drawTerrain(
      ctx,
      regions,
      buildings,
      collected,
      center,
      regions.flatMap((r) => r.platforms),
      performance.now() / 1000,
      true,
    )
    ctx.restore()
    ctx.fillStyle = '#120a24be'
    ctx.fillRect(0, 0, W, 38)
    ctx.fillRect(0, H - 14, W, 14)
    const step = zoom < 0.75 ? 400 : 200
    for (let x = Math.ceil((center - W / 2 / scale) / step) * step; inside(x); x += step) {
      ctx.fillStyle = '#e8aa72a2'
      ctx.fillRect(Math.round(X(x)), H - 13, 2, x % (step * 5) === 0 ? 12 : 5)
    }
    hit = []
    function tag(text, x, y, tint, size, p, back = '#1e1027f2') {
      ctx.font = size + 'px Jersey,monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      const w = Math.ceil(ctx.measureText(text).width) + 13,
        h = size + 5
      const active =
        selected &&
        (p.key ? selected.key === p.key : !selected.key && selected.x === p.x && selected.name === p.name)
      ctx.fillStyle = active ? gold : back
      ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2 + 3), w, h - 6)
      ctx.fillRect(Math.round(x - w / 2 + 3), Math.round(y - h / 2), w - 6, h)
      ctx.fillStyle = active ? '#2b1430' : tint
      ctx.fillText(text, Math.round(x), Math.round(y + 1))
      hit.push({ x, y, w, h, p })
      return w
    }
    for (const s of regions) {
      const x = X(s.i * width)
      if (!inside(s.i * width)) continue
      const p = places.find((p) => p.name === s.name && p.x === s.i * width)
      ctx.fillStyle = '#ffd4815c'
      ctx.fillRect(Math.round(X(s.a)), 3, 1, 38)
      tag(s.name, x, 19, s.boss ? danger : s.town ? mint : gold, W < 490 ? 18 : 22, p, '#211229de')
    }
    const occupied = []
    function noOverlap(x, y, w, h) {
      if (occupied.some((q) => Math.abs(q.x - x) * 2 < w + q.w + 5 && Math.abs(q.y - y) * 2 < h + q.h + 4))
        return false
      occupied.push({ x, y, w, h })
      return true
    }
    const sizeOf = (p) => (p.role === 'Boss' ? 46 : p.key === id ? 39 : 31) * limit(zoom, 0.76, 1.45)
    for (const p of visible) {
      const size = sizeOf(p)
      occupied.push({ x: X(p.x), y: Y(p.y) - size / 2, w: size * 0.85, h: size })
    }
    const nodes = places
      .filter((p) => p.type && onMap(p))
      .sort(
        (a, b) =>
          Number(['shop', 'forge', 'chest'].includes(b.type)) -
          Number(['shop', 'forge', 'chest'].includes(a.type)),
      )
    for (const p of nodes) {
      const x = X(p.x),
        y = Y(p.y)
      hit.push({ x, y: y - 5, w: 25, h: 23, p })
      const py = Math.min(y + 14, H - 25)
      if (zoom >= 1.5 || ['shop', 'forge', 'chest', 'camp', 'lookout'].includes(p.type)) {
        if (noOverlap(x, py, p.name.length * 8 + 8, 18)) {
          tag(p.name, x, py, gold, 16, p, '#241127db')
          ctx.fillStyle = gold
          ctx.fillRect(Math.round(x) - 2, py - 12, 4, 4)
        }
      }
    }
    for (const p of visible.toReversed()) {
      const x = X(p.x),
        y = Y(p.y)
      const size = sizeOf(p)
      ctx.fillStyle = '#1d0c23ae'
      ctx.beginPath()
      ctx.ellipse(x, y + 1, Math.round(size * 0.46), 4, 0, 0, Math.PI * 2)
      ctx.fill()
      mapFigure(ctx, p, x, y, size)
      hit.push({ x, y: y - size / 2, w: size, h: size, p })
    }
    for (const p of visible) {
      const x = X(p.x),
        y = Y(p.y)
      const title = (p.key === id ? 'You' : p.name) + (p.home ? ' · Home' : ' · ' + p.level)
      const tint = color(p, id)
      const h = zoom < 1.25 ? 16 : 19
      ctx.font = h + 'px Jersey,monospace'
      const w = ctx.measureText(title).width + 14
      const py = y - sizeOf(p)
      const edge = limit(x, w / 2 + 3, W - w / 2 - 3)
      let found = false
      for (const tx of [edge, edge - w * 0.63, edge + w * 0.63, edge - w, edge + w]) {
        if (tx < w / 2 || tx > W - w / 2) continue
        for (const ty of [py - 14, y + 16, py - 37]) {
          if (ty < 49 || ty > H - 24) continue
          if (!noOverlap(tx, ty, w, h + 6)) continue
          ctx.strokeStyle = tint
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(tx, ty)
          ctx.lineTo(x, ty > y ? y + 2 : py - 3)
          ctx.stroke()
          ctx.fillStyle = tint
          ctx.fillRect(Math.round(x) - 2, ty > y ? y : py - 5, 4, 4)
          tag(title, tx, ty, tint, h, p)
          found = true
          break
        }
        if (found) break
      }
    }
    if (selected && onMap(selected)) {
      const x = X(selected.x)
      ctx.strokeStyle = '#ffe566'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, Y(selected.y) - 8, 19, 0, 2 * Math.PI)
      ctx.stroke()
      ctx.fillStyle = gold
      ctx.fillRect(Math.round(x) - 2, H - 15, 4, 15)
    }
    list(filter === 'all' ? players : filter === 'places' ? places : visible)
    const current = selected ?? { x: center, y: view === 'all' ? here.y : centerY }
    $('mapTarget').textContent = selected
      ? selected.name +
        (selected.level ? ' · Lv. ' + selected.level : '') +
        '  ·  ' +
        selected.role +
        (selected.activity ? ' · ' + selected.activity : '')
      : here.name + (view === 'all' ? '' : ' · ' + levelName(centerY))
    $('targetDist').textContent = range(current) + ' from you'
    $('markHere').textContent = selected?.key && !selected.home ? 'Track' : 'Mark'
    $('markHere').disabled = current.key === id || !!current.dead
    canvas.dataset.center = String(Math.round(center))
    canvas.dataset.y = String(Math.round(centerY))
  }
  function list(items) {
    const el = $('mapList')
    const signature = filter + items.map((p) => p.key ?? p.name + p.x).join(',')
    if (el.dataset.items !== signature) {
      el.dataset.items = signature
      el.replaceChildren()
      if (!items.length) el.textContent = 'No one in sight. Scroll along the road.'
      for (const p of items) {
        const btn = document.createElement('button')
        btn.innerHTML =
          '<canvas width="80" height="80"></canvas><span><strong></strong><small></small></span>'
        btn.onclick = () => focus(btn.targetPoint)
        el.append(btn)
      }
    }
    items.forEach((p, i) => {
      const btn = el.children[i]
      btn.targetPoint = p
      btn.classList.toggle(
        'chosen',
        !!selected && (p.key ? selected.key === p.key : selected.x === p.x && selected.name === p.name),
      )
      const strong = btn.querySelector('strong')
      strong.style.color = color(p, id)
      strong.textContent = (p.key === id ? 'You' : p.name) + (p.level ? '  ·  Lv. ' + p.level : '')
      btn.querySelector('small').textContent =
        (p.dead ? 'Returning' : p.home ? 'Home' : p.role) + '  ·  ' + range(p)
      const icon = btn.querySelector('canvas')
      icon.hidden = !p.key
      if (p.key) {
        const g = icon.getContext('2d')
        g.clearRect(0, 0, 80, 80)
        mapFigure(g, { ...p, face: 1 }, 40, 76, p.skin >= 10 ? 54 : 72)
      }
    })
  }
  for (const [key, tab] of [
    ['near', 'mapNear'],
    ['all', 'mapPlayers'],
    ['places', 'mapPlaces'],
  ]) {
    $(tab).onclick = () => {
      filter = key
      $('mapList').scrollLeft = 0
      draw()
      for (const b of document.querySelectorAll('.mapTabs button'))
        b.setAttribute('aria-pressed', String(b.id === tab))
    }
    $(tab).setAttribute('aria-pressed', String(key === filter))
  }
  $('mapList').onwheel = (e) => {
    if (Math.abs(e.deltaX) < Math.abs(e.deltaY) && $('mapList').scrollWidth > $('mapList').clientWidth) {
      $('mapList').scrollLeft += e.deltaY
      e.preventDefault()
    }
  }
  $('toMe').onclick = () => {
    selected = null
    pan(me().x, me().y)
  }
  for (const btn of document.querySelectorAll('[data-height]'))
    btn.onclick = () => {
      const mode = btn.dataset.height
      const here = stage.map.at(center)
      const heights = { all: 435, sky: here.upper[2], road: here.y, cave: here.lower[2] }
      selected = null
      zoom = mode === 'all' ? 1 : 2
      pan(center, heights[mode], mode)
    }
  $('mapLeft').onclick = () => pan(center - width)
  $('mapRight').onclick = () => pan(center + width)
  $('mapMinus').onclick = () => magnify(-0.25)
  $('mapPlus').onclick = () => magnify(0.25)
  $('markHere').onclick = () =>
    mark(
      selected || {
        x: center,
        y: view === 'all' ? stage.map.at(center).y : centerY,
        name: stage.map.at(center).name,
      },
    )
  canvas.onwheel = (e) => {
    e.preventDefault()
    if (e.ctrlKey || e.metaKey) magnify(e.deltaY < 0 ? 0.25 : -0.25)
    else {
      const speed = e.deltaMode === 1 ? 18 : 1
      pan(
        center + ((e.deltaX + (e.shiftKey ? e.deltaY : 0)) * speed) / scale,
        centerY + ((e.shiftKey ? 0 : e.deltaY) * speed) / yScale,
      )
    }
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = { clientX: e.clientX, clientY: e.clientY, center, centerY }
  }
  canvas.onpointermove = (e) => {
    if (!drag) return
    const dx = ((e.clientX - drag.clientX) * W) / canvas.clientWidth
    const dy = ((e.clientY - drag.clientY) * H) / canvas.clientHeight
    if (Math.hypot(dx, dy) > 4) drag.moved = true
    if (drag.moved) {
      selected = null
      pan(drag.center - dx / scale, drag.centerY - dy / yScale)
    }
  }
  canvas.onpointercancel = () => (drag = null)
  canvas.onpointerup = (e) => {
    if (!drag || drag.moved) {
      drag = null
      return
    }
    drag = null
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) * W) / rect.width,
      y = ((e.clientY - rect.top) * H) / rect.height
    const target = hit.findLast((t) => Math.abs(t.x - x) < t.w / 2 + 3 && Math.abs(t.y - y) < t.h / 2 + 2)
    const point = center + (x - W / 2) / scale
    const pointY = (y - yOrigin) / yScale
    const path = stage.map
      .at(point)
      .platforms.filter(([a, b]) => a <= point && point <= b)
      .sort((a, b) => Math.abs(a[2] - pointY) - Math.abs(b[2] - pointY))[0]
    selected = target?.p || {
      name: stage.map.at(point).name,
      x: point,
      y: path?.[2] ?? pointY,
      role: 'Waypoint',
    }
    draw()
  }
  function keys(e) {
    if (e.target.tagName === 'INPUT') return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
      pan(center + ((e.key === 'ArrowLeft' ? -1 : 1) * 124) / scale)
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown')
      pan(center, centerY + ((e.key === 'ArrowUp' ? -1 : 1) * 77) / yScale)
    else if (e.key === 'Home') $('toMe').click()
    else if (e.key === '=' || e.key === '+') magnify(0.25)
    else if (e.key === '-') magnify(-0.25)
    else return
    e.preventDefault()
  }
  window.addEventListener('keydown', keys)
  const observer = new ResizeObserver(() => {
    size()
    draw()
  })
  observer.observe(canvas)
  size()
  draw()
  locate(center)
  const timer = setInterval(() => {
    locate(center)
    draw()
  }, 340)
  return {
    receive: (m) => {
      data = m
      draw()
    },
    close() {
      clearInterval(timer)
      observer.disconnect()
      window.removeEventListener('keydown', keys)
      return { center, centerY, view, zoom, filter, selected }
    },
  }
}
