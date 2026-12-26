import { SnapshotReader } from './snapshots.js'
import { moveRows } from './disciplines.js'
import { openMap } from './map.js'
import { inviteLink, inviteMessage } from './invite.js'
import { Stage, paintFaces, movePreview } from './stage.js'
import { aimTiming, directions, gamepadMask, specialFor, cooldown, smashes } from './commands.js'
import {
  Landscape,
  keys,
  roster,
  quests,
  trails,
  xpGoal,
  dashTime,
  catchDistance,
  riseTime,
  bossGoal,
  recipes,
  names,
  stock,
  distance,
  elevation,
  levelName,
} from './world.js'
import { settings, sound, wake } from './audio.js'

export function mount(prior, updateBuild) {
  const scope = new AbortController()
  const listen = (target, event, fn) => target.addEventListener(event, fn, { signal: scope.signal })
  const $ = (id) => document.getElementById(id)
  const snapshots = new SnapshotReader()
  const stage = prior?.stage ?? new Stage($('field'), settings)
  listen(document, 'visibilitychange', () => {
    if (document.hidden) stage.effects.length = 0
    else stage.resetPlayback()
  })
  if (prior) {
    Object.setPrototypeOf(stage, Stage.prototype)
    if (!Array.isArray(stage.effects)) stage.effects = []
    stage.map = new Landscape(stage.map.seed)
    stage.options = settings
    stage.resetPlayback()
    stage.resize()
  }
  const abilities = [
    [
      'attack',
      'J',
      'Attack',
      0,
      'Hold for jabs. Aim for tilts or aerials. Flick and attack together for a smash.',
    ],
    ['special', 'B', 'Special', 1, 'B or K plus a direction. Up recovers.'],
    ['rise', '↑ B', 'Recover', 2, 'Up + B or L launches you upward.'],
    ['power', 'I', 'Smash', 0, 'Hold, then release to launch.'],
    [
      'shield',
      'Shift',
      'Shield',
      9,
      'Hold to block. Release just before a hit to parry. Tap sideways to roll. Aim in the air to dodge.',
    ],
    ['grab', 'U', 'Grab', 10, 'Tap Attack during a grab to pummel once. Aim to throw.'],
    ['jump', 'Space', 'Jump', 4, 'Tap to hop. Hold for height. Press again in the air to double jump.'],
  ]
  const menus = [
    ['fighters', 'F', 'Fighters', 6],
    ['world', 'M', 'World', 5],
    ['bag', 'G', 'Bag', 8],
  ]
  const keybinds = {
    KeyA: 1,
    ArrowLeft: 1,
    KeyD: 2,
    ArrowRight: 2,
    KeyS: 4,
    ArrowDown: 4,
    KeyW: keys.up,
    Space: 8,
    ArrowUp: keys.up,
    KeyB: keys.special,
    KeyJ: 16,
    KeyU: keys.grab,
    KeyK: 32,
    KeyL: 64,
    KeyI: keys.power,
    ShiftLeft: keys.shield,
    ShiftRight: keys.shield,
  }
  const shortcuts = {
    KeyP: 'invite',
    KeyF: 'fighters',
    KeyR: 'leaders',
    KeyM: 'world',
    KeyG: 'bag',
    KeyQ: 'quests',
    Escape: 'settings',
    KeyH: 'settings',
  }
  const inputs = prior?.inputs ?? new Map()
  let id,
    profile,
    socket,
    online = 0,
    publicUrl = '',
    connected = false,
    modal = '',
    me,
    selected = 0,
    moveTab = prior?.moveTab || 'Specials',
    moveDemo = null,
    demoRequest = null,
    sparring = true,
    rankings = null
  let previousMask = prior?.previousMask ?? 0
  const icon = (i) => {
    const art =
      i === 9
        ? '<path fill="#2d5983" d="M12 1 22 5V13L18 19 12 23 6 19 2 13V5Z"/><path fill="#81ecfa" d="M12 3 20 6V12L17 17 12 21 7 17 4 12V6Z"/><path fill="#4574c4" d="M12 6 18 8V12L15 17 12 19 9 17 6 12V8Z"/><path fill="#fff2ac" d="M12 6 14 10 17 12 14 13 12 18 10 13 7 12 10 10Z"/>'
        : i === 10
          ? '<path fill="#ffae53" d="M3 13V8H6V3H10V1H14V3H19V6H22V13H20V17H17V21H7V18H5V15Z"/><path fill="#ffe19b" d="M5 9H7V5H10V9H11V3H14V8H15V5H18V10H16V12H12V11H6V13H4V9Z"/><path fill="#973f41" d="M7 15H9V12H14V14H11V16H18V18H7ZM15 11H20V13H15Z"/><path fill="#ef654e" d="M6 18H18V22H6Z"/>'
          : ''
    return art
      ? '<svg class="handKey" aria-hidden="true" shape-rendering="crispEdges" viewBox="0 0 24 24">' +
          art +
          '</svg>'
      : '<i class="icon i' + i + '" aria-hidden="true"></i>'
  }
  const portrait = (i) =>
    '<canvas class="portrait p' +
    i +
    '" data-fighter="' +
    i +
    '" width="208" height="160" style="--accent:' +
    roster[i].color +
    '" aria-hidden="true"></canvas>'
  const key = (k) => '<kbd>' + k + '</kbd>'
  const escape = (s) =>
    String(s)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
  const button = (label, id, style = 'primary', attrs = '') =>
    '<button class="' + style + '" id="' + id + '" ' + attrs + '>' + label + '</button>'
  const panelTitles = {
    invite: 'Invite friends',
    settings: 'Settings & controls',
    fighters: 'Choose your fighter   ·   ' + roster.length + ' available',
    world: 'World map',
    quests: 'Quest log',
    leaders: 'Knockout rankings',
    shop: 'Trail shop',
    bag: 'Bag & crafting',
    talk: 'Conversation',
    trade: 'Village shop',
  }
  const pad = (n) => String(n).padStart(2, '0')
  function slot([name, k, label, i, hint], isAbility) {
    return (
      '<button ' +
      (isAbility ? 'data-action' : 'data-panel') +
      '="' +
      name +
      '" class="slot" id="btn-' +
      name +
      '" title="' +
      (hint || label + ' (' + k + ')') +
      '" aria-label="' +
      label +
      ' (' +
      k +
      ')"><span class="socket">' +
      icon(i) +
      '<span class="cd"></span></span>' +
      key(k) +
      '<span class="caption">' +
      label +
      '</span></button>'
    )
  }
  $('abilities').innerHTML = abilities.map((a) => slot(a, true)).join('')
  $('links').innerHTML = menus.map((a) => slot(a, false)).join('')
  $('btn-fighters').dataset.count = roster.length
  $('btn-fighters').title = roster.length + ' fighters available · F'
  const actions = [...document.querySelectorAll('[data-action]')]
  const cd = ['shield', 'special', 'rise'].map((k) => $('btn-' + k).querySelector('.cd'))
  const send = (obj) => {
    if (socket?.readyState === 1) socket.send(JSON.stringify(obj))
  }
  function log(text, cls = 'system', name) {
    const line = document.createElement('div')
    if (name) {
      const who = document.createElement('span')
      who.className = cls
      who.textContent = name + '  '
      line.append(who)
    } else line.className = cls
    line.append(document.createTextNode(text))
    $('messages').append(line)
    while ($('messages').children.length > 12) $('messages').firstChild.remove()
  }
  function guide() {
    $('messages').replaceChildren()
    const div = document.createElement('div')
    div.className = 'guide'
    div.innerHTML =
      '<span>' +
      key('A') +
      key('D') +
      ' Move</span><span>' +
      key('W') +
      key('S') +
      ' Climb</span><span>' +
      key('E') +
      ' Use</span>'
    $('messages').append(div)
  }
  function note(text) {
    if (modal) {
      const el = $('content').querySelector('.feedback')
      if (el) {
        el.textContent = text
        return
      }
    }
    const row = document.createElement('div')
    row.textContent = text
    $('alerts').append(row)
    if ($('alerts').childElementCount > 3) $('alerts').firstChild.remove()
    setTimeout(() => row.remove(), 2350)
  }
  function drawProfile(p, first = false) {
    const old = profile
    profile = p
    const q = quests[p.quest],
      ready = p.progress >= q.goal
    $('username').textContent = p.name
    if (first || p.fighter !== old?.fighter) {
      $('hero').outerHTML = portrait(p.fighter).replace('<canvas ', '<canvas id="hero" ')
      $('hero').parentNode.title =
        roster[p.fighter].name + ' · Choose from ' + roster.length + ' fighters (F)'
      paintFaces($('hero').parentNode)
    }
    $('level').textContent = 'Lv. ' + p.level
    $('gold').textContent = p.coins.toLocaleString('en')
    $('xpfill').style.width = (p.xp / xpGoal(p.level)) * 100 + '%'
    $('xp').textContent = p.xp + ' / ' + xpGoal(p.level) + ' XP'
    $('questTitle').textContent = q.name
    $('questText').textContent = ready ? 'Claim reward' : q.text
    $('progress').textContent = ready ? '✓' : p.progress + '/' + q.goal
    $('progress').parentElement.classList.toggle('ready', ready)
    const f = roster[p.fighter]
    $('btn-special').title =
      'B / K · ' +
      f.move +
      '   |   B B · ' +
      f.discipline.follow +
      '   |   ← → B · ' +
      f.side[0] +
      '   |   ↑ B · ' +
      f.rise[0] +
      '   |   ↓ B · ' +
      f.low[0]
    $('btn-power').title = f.heavy.join(' · ')
    $('btn-rise').title = 'W + B / ↑ + K / L · ' + f.rise.join(' · ')
    if (!first && old) {
      if (old.quest === p.quest && old.progress < q.goal && ready) {
        note('Quest complete! Press Q to claim')
        sound('level')
      }
      if (p.completed > old.completed) {
        const was = quests[old.quest]
        log(was.name + '  +' + was.xp + ' XP  +' + was.gold + ' gold')
        sound('level')
      }
      if (p.level > old.level) {
        note('Level up!  Lv. ' + p.level)
        sound('level')
      }
    }
    if (['quests', 'shop', 'bag', 'trade'].includes(modal)) renderPanel()
  }
  const inviteX = new URLSearchParams(location.search).get('meet')
  const inviteHeight = new URLSearchParams(location.search).get('y')
  let atlas,
    tracked =
      prior?.tracked ?? (inviteX && /^-?\d{1,4}$/.test(inviteHeight) ? { y: Number(inviteHeight) } : null),
    previousMap = prior?.previousMap,
    lastLocate = 0
  let nearby = [],
    npc = null,
    pending = prior?.pending ?? new Map(),
    drafts = prior?.drafts ?? new Map(),
    model = 'Daily routines',
    region = '',
    marker = inviteX !== null && /^-?\d{1,10}$/.test(inviteX) ? Number(inviteX) : null
  function objectsNear() {
    if (!me || me.dead) return []
    const targets = []
    for (const f of stage.fighters.values()) {
      if (f.key >= 0 || f.dead || f.beast || Math.abs(f.x - me.x) > 175 || Math.abs(f.y - me.y) > 102)
        continue
      targets.push({ type: 'visit', id: f.key, x: f.x, y: f.y, label: 'Talk to ' + f.name })
    }
    const nodes = stage.map.nearby(me.x).flatMap((a) => a.nodes)
    for (const n of [...nodes, ...stage.buildings]) {
      if (Math.abs(n.x - me.x) > 120 || Math.abs(n.y - me.y) > 102 || stage.collected.has(n.id)) continue
      if (n.owner && n.owner !== profile.uid && n.type !== 'forge') continue
      const label =
        n.type === 'shop'
          ? 'Trade'
          : n.type === 'forge'
            ? 'Workshop'
            : n.owner
              ? 'Pack ' + names[n.type]
              : n.type === 'chest'
                ? 'Open chest'
                : 'Gather ' + names[n.type].toLowerCase()
      targets.push({ ...n, label })
      if (n.type === 'forge' && n.owner === profile.uid)
        targets.push({ ...n, type: 'remove', label: 'Pack workshop' })
    }
    return targets.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))
  }
  function use(n) {
    if (!n || modal) return
    if (n.type === 'visit') send({ t: 'visit', id: n.id })
    else if (n.type === 'shop') openPanel('trade')
    else if (n.type === 'forge') openPanel('bag')
    else if (n.owner) send({ t: 'demolish', key: n.id })
    else send({ t: 'take', key: n.id })
    sound('click')
  }
  function updateContext() {
    const here = stage.map.at(me.x)
    if (region !== here.name) {
      region = here.name
      $('area').textContent = region
    }
    const floor = levelName(me.y)
    const coordinate =
      (floor === 'Road' ? '' : floor + '  ·  ') + distance(me.x) + '  ' + elevation(me.y - here.y)
    if ($('channel').textContent !== coordinate) $('channel').textContent = coordinate
    const inRange = objectsNear()
    nearby = inRange.slice(0, 3)
    const signature = nearby.map((n) => n.id).join(',')
    if ($('interact').dataset.key !== signature) {
      $('interact').dataset.key = signature
      $('interact').replaceChildren()
      nearby.forEach((n, i) => {
        const btn = document.createElement('button')
        btn.innerHTML = key(['E', 'T', 'Y'][i]) + ' ' + escape(n.label)
        btn.onclick = () => use(n)
        $('interact').append(btn)
      })
    }
    if (tracked?.key) {
      const target = stage.fighters.get(tracked.key)
      if (target) {
        marker = target.x
        tracked.y = target.y
      } else if (performance.now() - lastLocate > 850) {
        send({ t: 'locate', id: tracked.key })
        lastLocate = performance.now()
      }
    }
    if (marker !== null) {
      const dx = marker - me.x
      const dy = (tracked?.y ?? stage.map.at(marker).y) - me.y
      $('marker').textContent =
        (Math.abs(dx) < 60 ? '' : dx < 0 ? '◀ ' : '▶ ') +
        (tracked?.name || stage.map.at(marker).name) +
        '  ' +
        (Math.abs(dx) < 60 ? '' : Math.round(Math.abs(dx) / 20) + ' m  ') +
        elevation(dy)
      $('marker').hidden = false
      if (Math.abs(dx) < 90 && Math.abs(dy) < 75 && !tracked?.key) {
        marker = null
        $('marker').hidden = true
      }
    }
    if (modal === 'talk' && (!inRange.some((n) => n.id === npc.id) || me.dead)) {
      closePanel()
      note('Conversation ended. Return to speak again.')
    }
    if (modal === 'trade' && !nearby.some((n) => n.type === 'shop')) closePanel()
    const boss = [...stage.fighters.values()].find(
      (f) => f.boss && Math.abs(me.x - f.x) < 710 && Math.abs(me.y - f.y) < 440 && !f.dead,
    )
    if ($('boss').hidden !== !boss) $('boss').hidden = !boss
    if (boss) {
      const goal = bossGoal(boss.level)
      const title = boss.name + '   ·   ' + boss.damage + ' / ' + goal + '%'
      if ($('bossLabel').textContent !== title) {
        $('bossLabel').textContent = title
        $('boss').querySelector('i').style.width = Math.max(0, 1 - boss.damage / goal) * 100 + '%'
      }
    }
  }
  listen($('field'), 'pointerdown', (e) => {
    const r = $('field').getBoundingClientRect()
    const x = stage.camera + ((e.clientX - r.left) / r.width) * 1440 - 720,
      y = ((e.clientY - r.top) / r.height) * 810 - stage.scrollY
    const node = nearby.find((n) => Math.abs(n.x - x) < 64 && n.y - y >= -10 && n.y - y < 135)
    if (node) use(node)
  })
  function drawFrame(frame, at) {
    const respawning = me?.state === 'dead'
    me = stage.receive(frame, id, at)
    if (!me || !profile) return
    // The host clears movement on KO and ignores input during the countdown.
    // Resume held directions without firing a stale attack on respawn.
    if (respawning && me.state !== 'dead' && previousMask & directions) transmit(previousMask & directions)
    const damage = me.damage + '%'
    if ($('damage').textContent !== damage) {
      $('damage').textContent = damage
      $('damage').style.color = me.damage >= 90 ? '#ff6d57' : me.damage >= 50 ? '#ffbd58' : ''
    }
    const stance = specialFor(previousMask)
    const repeat = stance === 'special' && me.followTime > 0
    const drawing = ['special', 'side'].includes(me.attack?.move) && me.state === 'charge'
    $('btn-special').classList.toggle('drawing', drawing)
    const braking =
      !!me.tether && !me.dashCd && Math.hypot(me.x - me.tether[0], me.y - me.tether[1]) >= catchDistance
    $('btn-shield').classList.toggle('repeat', braking)
    const dashLabel = $('btn-shield').querySelector('.caption')
    const spent = me.ground < 0 && stage.prediction.base?.airDodge && !me.tether
    const dashText = braking ? 'Catch' : spent ? 'Land first' : me.ground < 0 ? 'Dodge' : 'Shield'
    if (dashLabel.textContent !== dashText) dashLabel.textContent = dashText
    $('btn-special').classList.toggle('repeat', repeat)
    ;[
      [spent ? 0 : me.dashCd, dashTime],
      [repeat || drawing ? 0 : me[stance + 'Cd'] || 0, cooldown(roster[me.kind], stance)],
      [me.riseCd, riseTime],
    ].forEach(([time, total], i) => {
      if (!time && !cd[i].textContent) return
      cd[i].style.setProperty('--cool', Math.min(100, time / total / 10) + '%')
      const display = time ? (time / 1000).toFixed(1) : ''
      if (cd[i].textContent !== display) cd[i].textContent = display
    })
    const fill = me.state === 'charge' ? me.charge : 0
    $('btn-special').style.setProperty('--charge', (drawing ? fill : 0) + '%')
    $('btn-power').style.setProperty('--charge', (drawing ? 0 : fill) + '%')
    const caption = $('btn-special').querySelector('.caption')
    const label = drawing
      ? me.attack.move === 'side'
        ? 'Release'
        : me.kind === 0 && me.charge >= 23
          ? 'Release'
          : 'Hold B'
      : repeat
        ? 'B again'
        : { rise: 'Up B', low: 'Down B', side: 'Side B', special: 'Special' }[stance]
    const attack = $('btn-attack').querySelector('.caption')
    const dir = +!!(previousMask & keys.right) - +!!(previousMask & keys.left)
    const air = me.ground < 0
    const hint = air
      ? stance === 'rise'
        ? 'Up air'
        : stance === 'low'
          ? 'Down air'
          : dir
            ? dir === me.face
              ? 'Front air'
              : 'Back air'
            : 'Air attack'
      : stance === 'rise'
        ? 'Up tilt'
        : stance === 'low'
          ? 'Low tilt'
          : dir
            ? 'Side tilt'
            : 'Attack'
    if (attack.textContent !== hint) attack.textContent = hint
    if (caption.textContent !== label) caption.textContent = label
    if ($('respawn').hidden !== !me.dead) $('respawn').hidden = !me.dead
    if (me.dead) $('respawn').textContent = 'K.O.   ·   Back in ' + (me.dead / 1000).toFixed(1)
    updateContext()
    if (me.dead && modal) closePanel()
    for (const e of frame.events) {
      const [type, who, other] = e
      if (type === 'hit' && other === id && modal) {
        closePanel()
        note('Under attack!')
      }
      if (type === 'arrive' || type === 'left') {
        if (who !== id) log(other + (type === 'arrive' ? ' joined the world' : ' left the world'))
        continue
      }
      if (who === id && type === 'swing') {
        const label = moveLabel(me.kind, other, e[6], e[5])
        if (label) {
          $('moveReadout').textContent = label
          $('moveReadout')
            .getAnimations()
            .forEach((a) => a.cancel())
          $('moveReadout').animate(
            [
              { opacity: 1, transform: 'translate(-50%,4px)' },
              { offset: 0.1, opacity: 1, transform: 'translate(-50%,0)' },
              { offset: 0.73, opacity: 1 },
              { opacity: 0 },
            ],
            { duration: 890 },
          )
        }
      }
      if (!stage.late && (who === id || other === id || type === 'ko'))
        sound(type === 'swing' ? (smashes.has(other) ? 'power' : other === 'attack' ? 'swing' : other) : type)
      if (type === 'ko') {
        const winner = stage.fighters.get(other)
        const target = stage.fighters.get(who)
        if (e[5].includes(id)) {
          const msg =
            '+' +
            e[6] +
            ' XP   +' +
            e[7] +
            ' gold' +
            (target?.beast ? '   +' + (target.boss ? 3 : 1) + ' ash' : '')
          log('K.O.  ' + (target?.name || 'Rival') + '   ' + msg)
          note(msg)
        } else if (target) log(winner ? winner.name + ' knocked out ' + target.name : target.name + ' fell')
        if (who === id) {
          for (const [source, mask] of inputs) if (mask & ~directions) input(source, mask & directions)
        }
      }
    }
  }
  const cloud = document.querySelector('meta[name=world]')?.content
  let chapters = prior?.chapters || []
  let events = prior?.events || []
  const locateWorld = async () => {
    const r = await fetch(cloud, { method: 'POST', cache: 'no-store', signal: scope.signal })
    if (!r.ok) throw new Error('Waiting for the world')
    return (await r.json()).socket
  }
  let retry = 1000
  function reconnect() {
    if (scope.signal.aborted) return
    connected = false
    clearInput()
    $('online').textContent = 'Offline'
    $('dot').classList.remove('live')
    $('disconnect').hidden = false
    setTimeout(() => {
      if (!scope.signal.aborted) connect()
    }, retry)
    retry = Math.min(8000, retry * 1.6)
  }
  if (cloud) {
    const keepAlive = setInterval(async () => {
      if (!connected || document.hidden) return
      try {
        const { build } = await (await fetch('/version.json', { cache: 'no-store' })).json()
        if (build > Number(document.documentElement.dataset.build)) await locateWorld()
      } catch {}
    }, 20000)
    const renew = setInterval(() => {
      if (connected && !document.hidden) locateWorld().catch(() => {})
    }, 90000)
    scope.signal.addEventListener('abort', () => {
      clearInterval(keepAlive)
      clearInterval(renew)
    })
  }
  async function connect(existing) {
    try {
      if (existing) socket = existing
      else {
        const address = cloud
          ? await locateWorld()
          : (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play'
        if (scope.signal.aborted) return
        socket = new WebSocket(address)
      }
    } catch {
      return reconnect()
    }
    socket.onopen = () => {
      const token = sessionStorage.getItem('fighterSession') || localStorage.getItem('fighterProfile')
      send({ t: 'join', token, live: true, compact: 1 })
    }
    socket.onmessage = (event) => {
      const m = JSON.parse(event.data)
      switch (m.t) {
        case 'chronicle':
          chapters = m.chapters
          events = m.events || []
          stage.chronicle = Object.fromEntries(chapters.map((c) => [c.key, c.level]))
          if (m.news) log(m.news, 'user', 'Village news')
          if (modal === 'quests') renderPanel()
          break
        case 'build':
          updateBuild(m)
          break
        case 'hello':
          retry = 1000
          if (m.build) updateBuild({ build: m.build, files: ['public/client.js', 'public/style.css'] })
          id = m.id
          connected = true
          pending.clear()
          $('disconnect').hidden = true
          $('dot').classList.add('live')
          sessionStorage.setItem('fighterSession', m.token)
          if (m.extraTab) sessionStorage.setItem('extraTab', '1')
          if (!sessionStorage.getItem('extraTab')) localStorage.setItem('fighterProfile', m.token)
          stage.enter(m.seed)
          closePanel()
          drawProfile(m.p, true)
          guide()
          if (previousMask) transmit(previousMask)
          break
        case 'land':
          // Resource pickups also send a land packet. Preserve the cached
          // scenery when all the nearby buildings stayed the same.
          if (JSON.stringify(stage.buildings) !== JSON.stringify(m.buildings)) stage.buildings = m.buildings
          stage.collected = new Set(m.collected)
          break
        case 'visit':
          if (m.offered && (modal !== 'talk' || npc.id !== m.npc.id)) break
          npc = m.npc
          npc.offered = m.offered
          model = m.model
          openPanel('talk')
          break
        case 'reply': {
          const id = m.npc.id
          if (pending.get(id)?.request === m.request) pending.delete(id)
          if (modal === 'talk' && npc.id === id) {
            npc = m.npc
            model = m.generated ? m.model : 'Story dialogue'
            renderPanel()
          } else log(m.answer, 'user', m.npc.name)
          break
        }
        case 'talkError': {
          const turn = pending.get(m.id)
          if (turn && turn.request === m.request) {
            pending.delete(m.id)
            if (!drafts.has(m.id)) drafts.set(m.id, turn.text)
            if (modal === 'talk' && npc.id === m.id) renderPanel()
          }
          note(m.msg)
          break
        }
        case 'atlas':
          atlas?.receive(m)
          break
        case 'locate':
          if (tracked?.key === m.id) {
            if (m.x === null) {
              if (m.id > 0) {
                note(tracked.name + ' left the world.')
                marker = null
                $('marker').hidden = true
              }
              tracked = null
            } else {
              marker = m.x
              tracked.y = m.y
              tracked.name = m.name
            }
          }
          break
        case 'world': {
          const previousUrl = publicUrl
          if (modal !== 'talk') model = m.model
          publicUrl = m.publicUrl || ''
          online = m.online
          $('online').textContent = online + ' online'
          if (previousUrl !== publicUrl) {
            if (modal === 'world') updateMapInvite()
            if (modal === 'invite') renderPanel()
          }
          break
        }
        case 'preview':
          if (
            modal === 'fighters' &&
            selected === m.kind &&
            !!m.sequence[0]?.[2] === sparring &&
            $('fighterInfo')?.querySelector('.watching')?.dataset.move === m.move
          ) {
            moveDemo?.()
            moveDemo = movePreview(
              $('fighterInfo').querySelector('[data-full]'),
              m.kind,
              m.move,
              settings,
              m.sequence,
              () => {
                sparring = !sparring
                $('fighterInfo')?.querySelector('.watching')?.click()
              },
            )
          }
          break
        case 'profile':
          drawProfile(m.p)
          break
        case 'saved':
          closePanel()
          note(roster[profile.fighter].name + '  ·  ' + roster[profile.fighter].role)
          break
        case 'note':
          note(m.msg)
          break
        case 'frame':
          if (snapshots.read(m)) {
            if (!document.hidden) stage.inbox.push(m, performance.now())
          } else if (snapshots.tick != null) {
            snapshots.tick = null
            send({ t: 'compact' })
          }
          break
        case 'chat':
          log(m.text, m.id === id ? 'mine' : 'user', m.name)
          break
        case 'leaders':
          rankings = m.rows
          if (modal === 'leaders') renderPanel()
          break
      }
    }
    socket.onclose = reconnect
    if (existing?.readyState === 1) send({ t: 'compact' })
  }
  const readAim = aimTiming()
  function transmit(mask) {
    const now = performance.now(),
      flick = readAim(mask, now)
    send({ t: 'i', mask, flick, seq: stage.prediction.queue(mask, now, flick) })
  }
  function input(source, mask) {
    if (mask) inputs.set(source, mask)
    else inputs.delete(source)
    let value = 0
    for (const v of inputs.values()) value |= v
    if (value === previousMask) return
    previousMask = value
    for (const button of actions) button.classList.toggle('active', !!(value & keys[button.dataset.action]))
    if (connected) transmit(value)
  }
  function clearInput() {
    inputs.clear()
    input('', 0)
  }
  function chat(on) {
    clearInput()
    $('chatbox').hidden = !on
    $('chatbtn').hidden = on
    if (on) $('message').focus()
    else $('message').blur()
  }
  $('chatbtn').onclick = () => chat(true)
  $('chatbox').onsubmit = (e) => {
    e.preventDefault()
    const text = $('message').value.trim()
    if (text && connected) send({ t: 'chat', text })
    $('message').value = ''
    chat(false)
  }
  listen(document, 'pointerdown', (e) => {
    wake()
    if (!$('chatbox').hidden && !$('chatbox').contains(e.target)) chat(false)
  })
  listen(window, 'blur', clearInput)
  listen(document, 'visibilitychange', () => {
    if (document.hidden) clearInput()
  })
  listen(window, 'keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    wake()
    if (modal === 'fighters' && e.target.matches('.scrub') && e.code !== 'Escape' && e.code !== 'KeyV') return
    if (modal) {
      if (modal === 'fighters' && e.target.id !== 'nickname' && e.target.id !== 'close') {
        if (e.code === 'KeyV' && !e.repeat) {
          toggle('hitboxes')
          e.preventDefault()
          return
        }
        const columns = getComputedStyle(document.querySelector('.tiles')).gridTemplateColumns.split(
          ' ',
        ).length
        const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.code]
        if (delta && e.target.tagName !== 'INPUT') {
          e.preventDefault()
          chooseFighter((selected + delta + roster.length) % roster.length, true)
          return
        }
        if (
          (e.code === 'Enter' || e.code === 'NumpadEnter') &&
          !e.target.closest('[data-tab],[data-move],.demo')
        ) {
          e.preventDefault()
          if (!e.repeat) $('profileForm').requestSubmit()
          return
        }
      }
      if (e.code === 'Escape') {
        closePanel()
        e.preventDefault()
      } else if (shortcuts[e.code] === modal && e.target.tagName !== 'INPUT' && !e.repeat) closePanel()
      return
    }
    if (!$('chatbox').hidden) {
      if (e.code === 'Escape') chat(false)
      return
    }
    if (e.code === 'Enter' && !e.repeat) {
      if (document.activeElement?.tagName === 'BUTTON' && document.activeElement.matches(':focus-visible'))
        return
      chat(true)
      e.preventDefault()
    } else if (['KeyE', 'KeyT', 'KeyY'].includes(e.code) && !e.repeat) {
      use(nearby[['KeyE', 'KeyT', 'KeyY'].indexOf(e.code)])
      e.preventDefault()
    } else if (e.code === 'KeyV' && !e.repeat) {
      toggle('hitboxes')
      $('hitboxKey').hidden = !settings.hitboxes
      e.preventDefault()
    } else if (shortcuts[e.code] && !e.repeat) {
      openPanel(shortcuts[e.code])
      e.preventDefault()
    } else if (keybinds[e.code]) {
      e.preventDefault()
      if (!e.repeat) input(e.code, keybinds[e.code])
    }
  })
  listen(window, 'keyup', (e) => {
    if (keybinds[e.code]) input(e.code, 0)
  })
  for (const button of actions) {
    button.onpointerdown = (e) => {
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      input(e.pointerId, keys[button.dataset.action])
    }
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = (e) => input(e.pointerId, 0)
    button.oncontextmenu = (e) => e.preventDefault()
  }
  const remember = (frame, at) => stage.receive(frame, id, at, true)
  stage.readInput = () => {
    if (scope.signal.aborted) return
    const pad = navigator.getGamepads?.()?.[0]
    if (pad && document.hasFocus() && !modal && $('chatbox').hidden) {
      input('pad', gamepadMask(pad))
    } else if (inputs.has('pad')) input('pad', 0)
    stage.inbox.flush(remember, drawFrame)
  }
  function setAudio() {
    $('audio').classList.toggle('muted', !settings.sound)
    $('audio').setAttribute('aria-pressed', String(settings.sound))
  }
  function toggle(k) {
    settings[k] = !settings[k]
    localStorage.setItem(k, settings[k] ? '1' : '0')
    setAudio()
    wake()
    sound('click')
    if (k === 'hitboxes') $('hitboxKey').hidden = !settings.hitboxes
    if (modal === 'settings') renderPanel()
  }
  $('audio').onclick = () => toggle('sound')
  setAudio()
  $('hitboxKey').hidden = !settings.hitboxes
  const invitation = (position) => inviteLink(publicUrl, location.origin, position)
  function updateMapInvite() {
    const { url, scope } = invitation()
    $('inviteInfo').textContent = inviteMessage[scope]
    $('copylink').textContent = url ? 'Copy invite link' : 'How to invite'
  }
  async function copyInvite(url, trigger) {
    if (!url) return openPanel('invite')
    try {
      await navigator.clipboard.writeText(url)
      if (trigger.isConnected && url.startsWith(invitation().url)) trigger.textContent = 'Link copied!'
    } catch {
      if (!trigger.isConnected) return
      if (modal === 'world') openPanel('invite')
      const field = $('inviteUrl')
      if (!field) return
      field.value = url
      field.focus()
      field.select()
      $('shareHelp').textContent = 'Copy the selected link to share it.'
    }
  }
  function leaveMap() {
    atlas?.close()
    atlas = null
    $('panel').classList.remove('showMap')
  }
  function closePanel() {
    leaveMap()
    if (!modal) return
    if (modal === 'talk') send({ t: 'farewell', id: npc.id })
    modal = ''
    moveDemo?.()
    moveDemo = null
    $('veil').hidden = true
    $('hud').inert = false
    $('content').replaceChildren()
    clearInput()
  }
  function openPanel(type) {
    leaveMap()
    if (!profile || !connected) return
    chat(false)
    modal = type
    $('title').textContent = panelTitles[type]
    $('veil').hidden = false
    $('hud').inert = true
    selected = profile.fighter
    if (type === 'fighters') moveTab = 'Specials'
    if (type === 'leaders') send({ t: 'leaders' })
    $('panel').focus()
    renderPanel()
    sound('click')
  }
  $('close').onclick = closePanel
  $('veil').onclick = (e) => {
    if (e.target === $('veil')) closePanel()
  }
  document
    .querySelectorAll('[data-panel]')
    .forEach((btn) => (btn.onclick = () => openPanel(btn.dataset.panel)))
  function moveLabel(kind, move, combo, face) {
    const row = Object.values(moveRows(roster[kind]))
      .flat()
      .find((row) => row[3] === move)
    if (!row) return ''
    const name = move === 'attack' ? row[1] + ' ' + combo : row[1]
    return row[0].replace('← →', face < 0 ? '←' : '→') + '   ·   ' + name
  }
  function chooseFighter(i, keyboard = false) {
    const prev = $('f' + selected)
    if (prev) {
      prev.classList.remove('selected')
      prev.setAttribute('aria-pressed', 'false')
      prev.tabIndex = -1
    }
    selected = i
    const card = $('f' + selected)
    const f = roster[selected]
    card.classList.add('selected')
    card.tabIndex = 0
    card.setAttribute('aria-pressed', 'true')
    if (keyboard) card.focus({ preventScroll: true })
    card.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const info = $('fighterInfo')
    const comparing = info.querySelector('.watching')?.dataset.move
    clearTimeout(demoRequest)
    info.style.setProperty('--accent', f.color)
    const stat = (label, value) =>
      '<span>' + label + '<i style="--rating:' + Math.round(100 * value) + '%"></i></span>'
    const tabs = moveRows(f)
    const moves = tabs[moveTab]
    const tip = {
      Specials: `Tap any move to preview. <a href="/compare.html?fighter=${i}" target="_blank" rel="noopener">Watch ${f.name}’s moves together ↗</a>`,
      Ground: 'Aim then press J to tilt. Press Grab or U, then aim to throw.',
      Throws:'Grab with U or Shield + Attack. Aim while holding the rival. Forward follows your facing.',
      Air: matchMedia('(pointer: coarse)').matches
        ? 'Tap Jump + Attack for a short hop attack. Tap ↓ on descent to land faster.'
        : 'Space + J for a short hop attack. Tap ↓ on descent to land faster.',
      Smash: 'Flick a direction + J together or use I. Hold to charge, release to fire.',
    }
    if (f.discipline.weapon === 'shell') {
      tip.Ground = 'Weak hits cost damage but won’t stop you at low percent. Brace with a tilt or smash.'
      tip.Throws = 'Grab, then hold ↑ to toss. Jump and attack toward the rival as they rise.'
      tip.Air = matchMedia('(pointer: coarse)').matches
        ? 'Tap Jump. Attack near the top, then tap Jump + forward + Attack on landing.'
        : 'Tap Space. Press J near the top, then Space + forward + J on landing.'
    }
    if (f.discipline.weapon === 'arrow') {
      tip.Ground = 'Hold ↓, then attack to pull a rival in. Jump + ↑ + Attack catches them overhead.'
      tip.Air = 'Land mid-spin for a low hit. Forward and back thrusts hit hardest at the spearhead.'
      tip.Throws = 'Grab, then hold ↓ to bounce a rival forward. Jump and thrust toward them.'
      tip.Smash = 'Charge a side thrust, then aim ↑ or ↓. Down smash swings in front, then behind.'
    }
    if (f.discipline.weapon === 'silk') {
      tip.Air = 'After both forward kicks connect, tap Attack again to finish. Each air special adds landing time.'
    }
    if (f.discipline.weapon === 'stone') {
      tip.Air = 'Land after the first kick, then jump forward and attack before your rival recovers.'
    }
    if (f.discipline.weapon === 'magnet') {
      tip.Air = 'During your climb, tap ↓ to cut power or press ↑ + Attack to juggle a rival above you.'
    }
    if (f.discipline.weapon === 'thruster') {
      tip.Air = 'Attack as you fall. Land after the first kick, then jump forward and attack for a knee strike.'
    }
    if (f.discipline.weapon === 'fork') {
      tip.Air = matchMedia('(pointer: coarse)').matches
        ? 'Tap Jump. Attack as you fall, then tap Jump + ↑ + Attack.'
        : 'Tap Space. Press J as you fall, then Space + ↑ + J on landing.'
      tip.Ground = 'Hold ↓, then attack for Shin Cut. Follow with Jump + ↑ + Attack.'
    }
    info.innerHTML = `
      <div class="showcase">
        <canvas data-fighter="${i}" data-full width="360" height="300"></canvas>
        <div class="bio">
          <span class="fighter-id">NO. ${pad(i + 1)}${i === profile.fighter ? ' · EQUIPPED' : ''}</span>
          <h2>${f.name}</h2>
          <span class="role">${f.role}</span>
          <div class="ratings">${stat('Power', f.power / 15)}${stat('Speed', f.speed / 535)}${stat('Reach', f.reach / 176)}</div>
        </div>
      </div>
      <div class="moveTabs">${Object.keys(tabs)
        .map(
          (name) =>
            `<button type="button" aria-pressed="${name === moveTab}" data-tab="${name}">${name}</button>`,
        )
        .join('')}</div>
      <div class="moves" style="--rows:${moves.length}">${moves
        .map(
          ([key, name, hint, m]) => `
        <button type="button" class="moveRow" data-move="${m}" title="Preview ${name}"><kbd>${key}</kbd><span><strong>${name}</strong><small>${hint}</small></span></button>`,
        )
        .join('')}
      </div><div class="moveTip">${tip[moveTab]}</div>`
    for (const b of info.querySelectorAll('[data-tab]'))
      b.onclick = () => {
        moveTab = b.dataset.tab
        chooseFighter(i)
      }
    moveDemo?.()
    moveDemo = null
    for (const b of info.querySelectorAll('[data-move]')) {
      b.onclick = () => {
        moveDemo?.()
        info.querySelectorAll('[data-move]').forEach((r) => r.classList.toggle('watching', r === b))
        clearTimeout(demoRequest)
        demoRequest = setTimeout(() => {
          if (b.isConnected) send({ t: 'preview', kind: i, move: b.dataset.move, rival: sparring })
        }, 65)
      }
    }
    $('equip').textContent = i === profile.fighter ? 'Play as ' + f.name : 'Equip ' + f.name
    paintFaces(info)
    if (comparing) info.querySelector('[data-move="' + comparing + '"]')?.click()
  }
  function renderPanel() {
    const p = profile
    const content = $('content')
    const bind = (id, fn) => ($(id).onclick = fn)
    const feedback = '<div class="feedback note" role="status"></div>'
    if (modal === 'invite') {
      const { url, scope } = invitation()
      content.innerHTML = `
        <div class="inviteCard">
          ${
            url
              ? `
            <label for="inviteUrl">${scope === 'lan' ? 'Local network link' : 'Game link'}</label>
            <input type="text" readonly id="inviteUrl" spellcheck="false">
            <div class="row">
              <button class="primary" id="copyGame" aria-live="polite">Copy game link</button>
              <span class="small" role="status" id="shareHelp">${inviteMessage[scope]}</span>
            </div>
            <p class="small">To mark your spot for a friend, open the world map and choose <b>Copy invite link</b>.</p>
          `
              : `
            <h2>Start sharing this world</h2>
            <p>Open <b>Share Online.command</b> in the game folder on the host Mac, or run <b>npm run share</b> in a terminal.</p>
            <p>The public link will appear here when it’s ready. Keep the host awake while you play.</p>
          `
          }
          <a href="https://github.com/wiesenthal/2d-platform-fighter-mmo" target="_blank" rel="noopener noreferrer">View the game on GitHub ↗</a>
          ${cloud ? '' : '<p><a href="https://2d-platform-fighter-mmo.vercel.app/" target="_blank" rel="noopener noreferrer">Play in the shared cloud world ↗</a></p><p class="small">The cloud world has its own saved characters and stays available when this computer sleeps.</p>'}
        </div>`
      if (url) {
        const field = $('inviteUrl')
        field.value = url
        field.onclick = () => field.select()
        bind('copyGame', (event) => copyInvite(field.value, event.currentTarget))
      }
    }
    if (modal === 'fighters') {
      const currentName = $('nickname')?.value ?? p.name
      content.innerHTML = `
        <div class="roster">
          <div class="tiles" role="group" aria-label="Fighters">
            ${roster
              .map(
                (f, i) => `
              <button id="f${i}" type="button" aria-label="${f.name}" aria-pressed="false" tabindex="-1"
                class="tile${i === p.fighter ? ' equipped' : ''}${f.name.length > 9 ? ' long-name' : ''}" style="--accent:${f.color}">
                ${portrait(i)}<span>${f.name}<small>${f.role.split(' • ')[0]}</small></span>
              </button>`,
              )
              .join('')}
          </div>
          <div class="choice">
            <div id="fighterInfo" aria-live="polite"></div>
            <form id="profileForm">
              <label for="nickname">Player name</label>
              <input id="nickname" required maxlength="12" autocomplete="off" value="${escape(currentName)}">
              <button type="submit" class="primary" id="equip">Equip</button>
            </form>
            ${feedback}
          </div>
        </div>
        <div class="rosterFoot">
          <a class="compare" href="/compare.html" target="_blank" rel="noopener">Compare all 8 ↗</a>
          <span><kbd>← ↑ ↓ →</kbd> Select &nbsp; <kbd>Enter</kbd> Equip &nbsp; <kbd>Esc</kbd> Close</span>
          <span>Lv. ${p.level} &nbsp;·&nbsp; ${p.kos} KOs &nbsp;·&nbsp; ${p.falls} falls &nbsp;·&nbsp; ${p.bosses} bosses &nbsp;·&nbsp; ${p.damage}% dealt</span>
        </div>`
      roster.forEach((f, i) => {
        const tile = $('f' + i)
        tile.onclick = () => {
          chooseFighter(i)
          sound('click')
        }
        tile.ondblclick = () => $('profileForm').requestSubmit()
      })
      $('profileForm').onsubmit = (e) => {
        e.preventDefault()
        send({ t: 'hero', kind: selected, name: $('nickname').value })
      }
      chooseFighter(selected)
    }
    if (modal === 'world') {
      if (!me) return
      $('panel').classList.add('showMap')
      content.innerHTML =
        `
        <div class="mapTools">
          <button id="mapLeft" aria-label="Scroll west">◀</button>
          <span id="mapArea"></span><span id="mapPosition"></span>
          <button id="mapRight" aria-label="Scroll east">▶</button>
          <div class="heights" role="group" aria-label="Map height">
            <button data-height="all">All heights</button>
            <button data-height="sky">Cloudwalk</button>
            <button data-height="road">Road</button>
            <button data-height="cave">Caves</button>
          </div>
          <button id="toMe">Center on me</button>
          <button id="mapMinus" aria-label="Zoom out">−</button>
          <span id="mapZoom"></span>
          <button id="mapPlus" aria-label="Zoom in">+</button>
        </div>
        <canvas id="preview" tabindex="0" aria-label="Live world map. Scroll, drag or use the arrow keys."></canvas>
        <div class="mapFocus">
          <div><strong id="mapTarget"></strong><span id="targetDist"></span></div>
          <span class="small" id="mapHints">Drag or use arrows · Shift + scroll moves sideways</span>
          <button class="secondary" id="clearMark">Clear</button><button class="primary" id="markHere">Mark</button>
        </div>
        <div class="mapTabs">
          <button id="mapNear"></button><button id="mapPlayers"></button><button id="mapPlaces">Places & supplies</button>
        </div>
        <div id="mapList"></div>
        <div class="row mapFooter">
          <button class="primary" id="copylink">Copy invite link</button>
          <span id="inviteInfo" class="small"></span>
          <button class="secondary end" id="ranks">Rankings</button>
        </div>` + feedback
      updateMapInvite()
      $('clearMark').hidden = marker === null
      bind('clearMark', () => {
        marker = tracked = null
        $('marker').hidden = true
        $('clearMark').hidden = true
      })
      atlas = openMap(
        stage,
        send,
        (p) => {
          marker = p.x
          tracked = { key: p.home ? null : p.key, name: p.name, y: p.y }
          closePanel()
        },
        previousMap,
      )
      previousMap = null
      bind('ranks', () => openPanel('leaders'))
      bind('copylink', (event) => copyInvite(invitation(me).url, event.currentTarget))
    }
    if (modal === 'quests') {
      const q = quests[p.quest],
        ready = p.progress >= q.goal
      content.innerHTML =
        '<div class="row">' +
        icon(8) +
        '<div><h2>' +
        q.name +
        '</h2>' +
        q.text +
        '   ·   <b>' +
        p.progress +
        ' / ' +
        q.goal +
        '</b></div></div>' +
        '<p>' +
        q.story +
        '</p><p class="small">' +
        q.hint +
        '</p><div class="row"><strong>+' +
        q.xp +
        ' XP   ·   +' +
        q.gold +
        ' gold</strong>' +
        (q.type === 'choice'
          ? button('Ring it', 'ring') + button('Carry it', 'carry', 'secondary')
          : button(ready ? 'Claim reward' : 'In progress', 'claim', 'primary end', ready ? '' : 'disabled')) +
        '</div><p class="small">' +
        p.completed +
        ' completed   ·   ' +
        p.kos +
        ' lifetime knockouts</p>' +
        (p.ending
          ? '<p class="note">' +
            (p.ending === 'ring'
              ? 'Storm clouds gather. Across the pass, families are calling each other by names no one has spoken in years.'
              : 'The sky clears. You remember every face. Tonight, the last empty place at supper is yours.') +
            '</p>'
          : '') +
        quests
          .slice(0, Math.min(p.completed, 11))
          .reverse()
          .map(
            (chapter) =>
              '<details><summary>' + chapter.name + '</summary><p>' + chapter.story + '</p></details>',
          )
          .join('')
      if (chapters.length)
        content.insertAdjacentHTML(
          'beforeend',
          '<section class="chronicle"><h2>Village chronicle</h2><p class="small">Every traveler can add one voice per resident and topic. Six voices change the world.</p>' +
            chapters
              .map(
                (c) =>
                  '<article class="chapter ' +
                  c.key +
                  '"><div><strong>' +
                  escape(c.title) +
                  '</strong><b>' +
                  Math.min(c.voices, 6) +
                  ' / 6</b></div><div class="lights">' +
                  Array.from(
                    { length: 6 },
                    (_, i) => '<i class="' + (i < c.voices ? 'lit' : '') + '"></i>',
                  ).join('') +
                  '</div><p>' +
                  escape(c.line) +
                  '</p></article>',
              )
              .join('') +
            '</section>',
        )
      const stories = Object.values(p.stories || {})
      if (events.length)
        content.insertAdjacentHTML(
          'beforeend',
          '<h2>Word on the road</h2>' +
            events.map((line) => '<p class="villageEvent">' + escape(line) + '</p>').join(''),
        )
      if (stories.length)
        content.insertAdjacentHTML(
          'beforeend',
          '<h2>Village stories</h2>' +
            stories
              .map(
                (s) =>
                  '<details><summary>' +
                  escape(s.name) +
                  ' · ' +
                  escape(s.title) +
                  '</summary><p>' +
                  escape(s.text) +
                  '</p></details>',
              )
              .join(''),
        )
      if (q.type === 'choice')
        for (const choice of ['ring', 'carry']) bind(choice, () => send({ t: 'claim', choice }))
      else bind('claim', () => send({ t: 'claim' }))
    }
    if (modal === 'talk') {
      const n = npc
      const waiting = pending.get(n.id)
      const current = $('words')
      const selection =
        current?.dataset.person === String(n.id) ? [current.selectionStart, current.selectionEnd] : null
      $('title').textContent = n.name + '  ·  Lv. ' + n.level
      const favor = n.favor
      const tradeStory = favor?.known
        ? '<details ' +
          (n.offered ? 'open' : '') +
          '><summary>' +
          escape(favor.title) +
          '</summary><p>' +
          escape(favor.text) +
          '</p></details>'
        : favor
          ? '<div class="row favor"><span>Personal story  ·  ' +
            escape(favor.title) +
            '</span>' +
            button(
              'Give 1 ' + names[favor.item],
              'offer',
              'secondary end',
              p.bag[favor.item] && !waiting ? '' : 'disabled',
            ) +
            '</div>'
          : ''
      content.innerHTML =
        '<div class="row">' +
        (n.skin === -1
          ? portrait(n.kind).replace('<canvas ', '<canvas data-resident ')
          : '<canvas id="face" width="90" height="90"></canvas>') +
        '<div><h2>' +
        escape(n.role.charAt(0).toUpperCase() + n.role.slice(1)) +
        (n.activity ? ' · ' + escape(n.activity) : '') +
        '</h2><span class="small">Trust ' +
        n.trust +
        (n.turns ? '   ·   ' + n.turns + (n.turns === 1 ? ' exchange' : ' exchanges') : '') +
        '</span></div>' +
        button('Any news?', 'news', 'secondary end', waiting ? 'disabled' : '') +
        '</div>' +
        '<div id="history" role="log" aria-live="polite">' +
        (!n.history.length || n.offered || n.known
          ? '<p class="dialogue">' + escape(n.greeting || 'Hello. What’s on your mind?') + '</p>'
          : '') +
        n.history
          .map(
            (h) =>
              '<p class="question"><span>You</span>' +
              escape(h.q) +
              '</p><p class="reply"><span>' +
              escape(n.name) +
              '</span>' +
              escape(h.a) +
              '</p>',
          )
          .join('') +
        (waiting
          ? '<p class="question" id="pending"><span>You</span>' +
            escape(waiting.text) +
            '</p><p class="small" id="thinking" role="status">' +
            escape(n.name) +
            ' is thinking…</p>'
          : '') +
        '</div>' +
        '<form id="talkForm" class="row"><input id="words" autocomplete="off" maxlength="180" data-person="' +
        n.id +
        '" placeholder="' +
        (waiting ? 'Write a follow-up…' : 'Talk to ' + escape(n.name) + '…') +
        '" aria-label="Speak to ' +
        escape(n.name) +
        '" required>' +
        button('Say', 'say', 'primary', waiting ? 'disabled' : '') +
        '</form>' +
        tradeStory +
        '<p class="small">' +
        escape(model) +
        (n.cloud
          ? '   ·   Groq processes chat. Residents remember you and share topics with the village.'
          : '   ·   The world keeps moving.') +
        '</p>' +
        feedback
      if ($('face')) stage.portrait($('face'), n.skin)
      if ($('offer')) bind('offer', () => send({ t: 'offer', id: n.id }))
      const history = $('history')
      history.scrollTop = history.scrollHeight
      const words = $('words')
      words.value = drafts.get(n.id) || ''
      words.oninput = () => {
        if (words.value) drafts.set(n.id, words.value)
        else drafts.delete(n.id)
      }
      words.focus()
      if (selection) words.setSelectionRange(...selection)
      function speak(text, keepDraft = false) {
        if (waiting || !text) return
        const request = String(Date.now()) + '-' + n.id
        pending.set(n.id, { text, request })
        if (!keepDraft) drafts.delete(n.id)
        n.offered = false
        send({ t: 'talk', id: n.id, text, request })
        renderPanel()
      }
      bind('news', () => speak('Any news? What changed since the travelers came through?', true))
      $('talkForm').onsubmit = (e) => {
        e.preventDefault()
        speak($('words').value.trim())
      }
    }
    if (modal === 'bag' || modal === 'trade') {
      const atForge = nearby.some((n) => n.type === 'forge')
      const backpack =
        '<div class="supplies">' +
        Object.entries(p.bag)
          .map(([k, v]) => '<span>' + names[k] + ' <b>' + v + '</b></span>')
          .join('') +
        '</div>'
      if (modal === 'bag') {
        content.innerHTML =
          backpack +
          '<div class="row">' +
          button('Drink tonic', 'drink', 'secondary', p.bag.tonic ? '' : 'disabled') +
          button('Trails', 'trails', 'secondary') +
          button('Ranks', 'ranks', 'secondary end') +
          '</div><h2>Craft & build</h2>' +
          feedback +
          recipes
            .map((r) => {
              const costs = { ...r.cost }
              if (r.key === 'tonic' && atForge) costs.herb = 1
              const enough = Object.entries(costs).every(([key, value]) => p.bag[key] >= value)
              return (
                '<div class="setting"><div><b>' +
                r.name +
                '</b><br><span class="small">' +
                r.tip +
                '</span></div>' +
                button(
                  Object.entries(costs)
                    .map(([k, n]) => n + ' ' + names[k])
                    .join(' + '),
                  'craft' + r.key,
                  enough ? 'primary' : 'secondary',
                  enough ? '' : 'disabled',
                ) +
                '</div>'
              )
            })
            .join('') +
          '<p class="small">Gather at sparkling plants and crystals with E. Build on open ground outside towns. Structures are shared.</p>'
        for (const r of recipes) bind('craft' + r.key, () => send({ t: 'craft', key: r.key }))
        bind('drink', () => send({ t: 'craft', key: 'drink' }))
        bind('trails', () => openPanel('shop'))
        bind('ranks', () => openPanel('leaders'))
      } else {
        content.innerHTML =
          '<p><b>' +
          p.coins +
          ' gold</b>   ·   ' +
          region +
          '</p>' +
          backpack +
          feedback +
          stock
            .map(
              ([k, n]) =>
                '<div class="setting">' +
                names[k] +
                '<span class="end row">' +
                button('Sell ' + Math.floor(n * 0.6), 'sell' + k, 'secondary', p.bag[k] ? '' : 'disabled') +
                button('Buy ' + n, 'buy' + k, 'primary', p.coins >= n ? '' : 'disabled') +
                '</span></div>',
            )
            .join('')
        stock.forEach(([key]) =>
          ['buy', 'sell'].forEach((id) => bind(id + key, () => send({ t: 'trade', key, buy: id === 'buy' }))),
        )
      }
    }
    if (modal === 'leaders') {
      content.innerHTML =
        '<p>Lifetime knockouts</p>' +
        (rankings === null
          ? '<p>Loading…</p>'
          : rankings.length
            ? rankings
                .map(
                  (r, i) =>
                    '<div class="score"><b>' +
                    pad(i + 1) +
                    '</b>' +
                    portrait(roster[r.fighter] ? r.fighter : 0) +
                    escape(r.name) +
                    ' <span class="small">Lv. ' +
                    r.level +
                    '</span><strong class="end">' +
                    r.kos +
                    ' KOs</strong></div>',
                )
                .join('')
            : '<p class="small">Earn the first knockout to take the lead.</p>') +
        '<p class="row">' +
        icon(7) +
        'You   ·   ' +
        p.kos +
        ' KOs   ·   ' +
        p.bosses +
        ' bosses</p>'
    }
    if (modal === 'shop') {
      content.innerHTML =
        '<p>Equip a particle trail. <b>' +
        p.coins +
        ' gold</b> available.</p><div class="purchases">' +
        trails
          .map((item, i) => {
            const owned = p.owned.includes(i),
              locked = p.level < item.level
            const disabled = p.trail === i || (!owned && (p.coins < item.cost || locked))
            return (
              '<div class="item"><i style="color:' +
              (item.color || '#634860') +
              '"></i>' +
              item.name +
              button(
                p.trail === i
                  ? 'Equipped'
                  : owned
                    ? 'Equip'
                    : locked
                      ? 'Lv. ' + item.level + ' required'
                      : 'Buy · ' + item.cost + ' gold',
                'trail' + i,
                'secondary',
                disabled ? 'disabled' : '',
              ) +
              '</div>'
            )
          })
          .join('') +
        '</div><p class="small">Level up through quests and knockouts. Trails are cosmetic.</p>'
      trails.forEach((item, i) =>
        bind('trail' + i, () => {
          sound('click')
          send({ t: 'trail', index: i })
        }),
      )
    }
    if (modal === 'settings') {
      const controls = [
        ['A D', 'Move / air drift'],
        ['W S', 'Aim or climb a ladder'],
        ['S Space', 'Drop through a ledge'],
        ['Space', 'Tap to hop, hold to jump'],
        ['Space J', 'Short hop attack'],
        ['S', 'Fast fall on descent'],
        ['Shift', 'Shield or air dodge'],
        ['J', 'Jab combo (hold)'],
        ['Dir J', 'Tilt / aerial'],
        ['I', 'Directional smash'],
        ['S Shift', 'Parry, then guard'],
        ['U', 'Grab, then aim to throw'],
        ['B', roster[p.fighter].move],
        ['W B', roster[p.fighter].rise[0]],
        ['A/D B', roster[p.fighter].side[0]],
        ['S B', roster[p.fighter].low[0]],
        ['V', 'Show hitboxes'],
        ['L', 'Up special shortcut'],
        ['Enter', 'World chat'],
        ['Q', 'Quest log'],
        ['F', 'Fighters'],
        ['M', 'World map'],
        ['P', 'Invite friends'],
        ['G', 'Bag / craft'],
        ['E', 'Interact'],
        ['R', 'Rankings'],
      ]
      content.innerHTML =
        '<div class="keylist">' +
        controls
          .map(
            ([buttons, text]) =>
              '<div>' + buttons.split(' ').map(key).join('') + '<span>' + text + '</span></div>',
          )
          .join('') +
        '</div>' +
        '<p class="small">Hold a direction before J to tilt. Flick both together to smash. In the air, tap B then back to reverse a special.</p>' +
        '<p class="small">Land or steer back inside the 36 m line. When it turns gold, press Shift or tap Catch.</p>' +
        '<details><summary>Gamepad controls</summary><p class="small">Steer with the left stick. Aim smashes and aerials with the right. A jumps, X attacks, B uses specials and Y recovers. Grab with the left trigger. Press a bumper to shield or air dodge. Aim to dodge in any direction.</p></details>' +
        [
          ['sound', 'Sound effects'],
          ['music', 'Music'],
          ['shake', 'Screen shake'],
          ['hitboxes', 'Hitboxes'],
        ]
          .map(
            ([k, label]) =>
              '<div class="setting">' +
              label +
              button(settings[k] ? 'On' : 'Off', k, 'secondary', 'aria-pressed="' + settings[k] + '"') +
              '</div>',
          )
          .join('') +
        (document.fullscreenEnabled
          ? '<div class="setting">Fullscreen' +
            button(document.fullscreenElement ? 'Exit' : 'Enter', 'fullscreen', 'secondary') +
            '</div>'
          : '') +
        '<p class="small">2D Platform Fighter MMO   ·   Live fights continue while menus are open. Progress saves to this browser’s profile on the server.</p>' +
        feedback
      for (const k of ['sound', 'music', 'shake']) bind(k, () => toggle(k))
      if ($('fullscreen'))
        bind('fullscreen', async () => {
          try {
            if (document.fullscreenElement) await document.exitFullscreen()
            else await document.documentElement.requestFullscreen()
            renderPanel()
          } catch {
            note('Fullscreen is unavailable in this browser.')
          }
        })
    }
    paintFaces(content)
  }
  if (prior) {
    ;({ id, profile, online, publicUrl, connected, me, npc, model, marker, rankings } = prior)
    if (profile) {
      if (!roster[profile.fighter]) profile.fighter = 0
      drawProfile(profile, true)
      $('online').textContent = online + ' online'
      $('dot').classList.toggle('live', connected)
      $('disconnect').hidden = connected
      $('interact').removeAttribute('data-key')
      if (me) updateContext()
    }
    if (prior.modal) {
      openPanel(prior.modal)
      selected = roster[prior.selected] ? prior.selected : profile.fighter
      moveTab = prior.moveTab || 'Specials'
      if (modal === 'fighters') renderPanel()
    }
    if (prior.chat) chat(true)
    if (prior.input && $(prior.input)) {
      $(prior.input).value = prior.draft
      $(prior.input).focus()
      $(prior.input).setSelectionRange(prior.start, prior.end)
    }
  }
  connect(prior?.socket?.readyState <= 1 ? prior.socket : null)
  return () => {
    scope.abort()
    moveDemo?.()
    const field = document.activeElement?.tagName === 'INPUT' ? document.activeElement : null
    return {
      stage,
      socket,
      chapters,
      events,
      id,
      profile,
      online,
      publicUrl,
      connected,
      me,
      npc,
      pending,
      drafts,
      model,
      marker,
      tracked,
      previousMap: atlas?.close(),
      rankings,
      modal,
      selected,
      moveTab,
      inputs,
      previousMask,
      chat: !$('chatbox').hidden,
      input: field?.id,
      draft: field?.value,
      start: field?.selectionStart,
      end: field?.selectionEnd,
    }
  }
}
