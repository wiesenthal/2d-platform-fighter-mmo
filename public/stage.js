import { hasGear, gearShot, equipment } from './arsenal.js'
import {
  clearLabelY,
  contactPoint,
  unpackAttack,
  guardOrb,
  hitDirection,
  impact,
  previewContact,
  swingTrail,
  wakePuff,
} from './combat-art.js'
import { strikeArt } from './strike-art.js'
import { drawLizard, drawLizardShot, crown } from './lizard-art.js'
import { fighterSprite, restFrame } from './fighter-art.js'
import { sprites } from './sprites.js'
import { Scenery, FrameBudget } from './scenery.js'
import {
  DisplayClock,
  FrameInbox,
  Playback,
  Prediction,
  remotePose,
  drawShots,
  followCamera,
} from './playback.js'
import { Landscape, roster, tetherLength, catchDistance, limit, trails, names, ladderAt } from './world.js'

import { arrivalSheet, actionSheet, sceneryCells } from './sheets.js'
import { actionFrame, body, shotTrace, artIndex, heroArt, stature, poseInfo, neutralPose } from './motion.js'
import { smashes, aerials } from './commands.js'

const round = Math.round
const TAU = 2 * Math.PI
const spriteVersions = /* sprite revisions */ {}
function urlFor(name, ext = 'png') {
  return '/art/' + name + '.' + ext + '?v=' + spriteVersions[name]
}
const frames = (globalThis.fighterFrames = {})
const props = (globalThis.fighterProps = {})
const terrain = {},
  island = {}
let sceneryVersion = 0
const loaded = new Set()
const details = []
const actions = []
let active = 0

// A crowd or a map pan must not flood a shared connection. Give visible
// fighters precedence over the high-resolution scenery pass.
function pump() {
  while (active < 3 && (actions.length || details.length)) {
    const job = actions.shift() || details.shift()
    active++
    job()
      .catch((error) => console.warn('Could not load artwork.', error))
      .finally(() => {
        active--
        pump()
      })
  }
}

function placeScenery(name, images) {
  if (name === 'terrain') terrain.pixels = images[0]
  else if (name === 'island') island.pixels = images[0]
  else props[name] = images
  sceneryVersion++
}

function groupBySource(cells) {
  const groups = new Map()
  for (const [i, cell] of cells.entries()) {
    if (!groups.has(cell.source)) groups.set(cell.source, [])
    groups.get(cell.source).push(i)
  }
  return groups
}

function original(cells, indices) {
  const { source, threshold } = cells[indices[0]]
  const url = urlFor(source, source.startsWith('motion') ? 'webp' : 'png')
  return sprites(
    url,
    indices.map((i) => cells[i].box),
    threshold,
  )
}

// Resident and terrain cells still use the original packed world sheet.
const residentCells = heroArt
const arrival = arrivalSheet(residentCells)
const surroundings = groupBySource(sceneryCells)
try {
  const cells = await sprites(urlFor('arrival', 'webp'), arrival.boxes, 0)
  frames.idle = cells.slice(0, residentCells)
  for (const [name, indices] of surroundings)
    placeScenery(
      name,
      indices.map((i) => cells[residentCells + i]),
    )
} catch (error) {
  console.warn('Using individual sprites for the opening scene.', error)
  frames.idle = []
}

function loadActions(k) {
  if (loaded.has(k) || k >= 16) return
  loaded.add(k)
  actions.push(async () => {
    const { cells, boxes } = actionSheet(k)
    const name = 'fighter' + k
    const put = (i, image) => {
      const track = (frames[cells[i].pose] ??= [])
      track[k] = image
    }
    const current = cells.every(({ source }) => spriteVersions[name] >= spriteVersions[source])
    if (current) {
      try {
        const images = await sprites(urlFor(name, 'webp'), boxes, 0)
        images.forEach((image, i) => put(i, image))
        paintFaces()
        return
      } catch (error) {
        console.warn('Using original artwork for ' + k, error)
      }
    }
    // Artists can still replace an individual PNG or motion sheet live.
    try {
      for (const indices of groupBySource(cells).values()) {
        const images = await original(cells, indices)
        indices.forEach((i, j) => put(i, images[j]))
        if (indices.includes(0)) paintFaces()
      }
    } catch (error) {
      console.warn('Retrying artwork for ' + k, error)
      setTimeout(() => {
        loaded.delete(k)
        if (frames === globalThis.fighterFrames) paintFaces()
      }, 5000)
    }
  })
  pump()
}

let requestedDetails = false
function refineScenery() {
  if (requestedDetails) return
  requestedDetails = true
  for (const [name, indices] of surroundings) {
    if (
      (name === 'folk' || name === 'beasts') &&
      props[name] &&
      spriteVersions.arrival >= spriteVersions[name]
    )
      continue
    const refine = async () => {
      try {
        placeScenery(name, await original(sceneryCells, indices))
      } catch (error) {
        console.warn('Could not refine ' + name, error)
        const missing =
          name === 'terrain' ? !terrain.pixels : name === 'island' ? !island.pixels : !props[name]
        if (missing && frames === globalThis.fighterFrames)
          setTimeout(() => {
            details.push(refine)
            pump()
          }, 5000)
      }
    }
    details.push(refine)
  }
  pump()
}

if (!terrain.pixels) refineScenery()

const focus = [
  [0.55, 0.29],
  [0.55, 0.27],
  [0.54, 0.27],
  [0.55, 0.29],
  [0.55, 0.35],
  [0.62, 0.3],
  [0.55, 0.29],
  [0.6, 0.29],
  [0.54, 0.3],
  [0.62, 0.31],
  [0.67, 0.46],
  [0.72, 0.4],
  [0.68, 0.38],
  [0.63, 0.31],
  [0.58, 0.28],
  [0.69, 0.31],
  [0.61, 0.29],
  [0.58, 0.26],
  [0.61, 0.36],
  [0.59, 0.24],
  [0.56, 0.28],
  [0.58, 0.25],
  [0.62, 0.32],
  [0.6, 0.28],
  [0.54, 0.3],
  [0.62, 0.31],
  [0.61, 0.27],
  [0.53, 0.24],
  [0.47, 0.3],
  [0.56, 0.21],
  [0.55, 0.27],
  [0.58, 0.28],
  [0.5, 0.4],
  [0.6, 0.28],
  [0.56, 0.32],
  [0.55, 0.33],
]

// The combat crown is a separate object that leaves the head when thrown.
let royalPortrait
function portraitSprite(k) {
  const body = fighterSprite(k, 'idle')
  if (k !== 0) return body
  if (!royalPortrait) {
    const portrait = document.createElement('canvas')
    portrait.width = body.width
    portrait.height = body.height
    const ctx = portrait.getContext('2d')
    ctx.drawImage(body, 0, 0)
    crown(ctx, 93, body.baseline - 102 - body.rootY, 0.52, -0.08)
    royalPortrait = portrait
  }
  return royalPortrait
}

export function paintFaces(parent = document) {
  for (const canvas of parent.querySelectorAll('canvas[data-fighter]')) {
    const k = +canvas.dataset.fighter
    const resident = canvas.hasAttribute('data-resident')
    const pic = resident ? frames.idle[k] : portraitSprite(k)
    if (resident && !pic) loadActions(k)
    if (canvas.dataset.preview) continue
    if (!pic || canvas.art === pic) continue
    const w = canvas.width,
      h = canvas.height
    const c = canvas.getContext('2d')
    c.clearRect(0, 0, w, h)
    canvas.art = pic
    c.imageSmoothingEnabled = resident
    c.imageSmoothingQuality = 'high'
    if (canvas.hasAttribute('data-full')) {
      const scale = Math.min((w - 12) / pic.width, (h - 12) / pic.height)
      c.drawImage(
        pic,
        round((w - pic.width * scale) / 2),
        round(h - 6 - pic.height * scale),
        round(pic.width * scale),
        round(pic.height * scale),
      )
      continue
    }
    const tile = !!canvas.closest('.tile')
    const [cx, cy] = resident
      ? focus[k] || [0.5, 0.29]
      : tile
        ? [[0.43, 0.51, 0.47, 0.445, 0.456, 0.47, 0.52, 0.46][k], 0.433]
        : [0.54, 0.367]
    const scale = h / (pic.height * (resident ? 0.69 : tile ? (k === 1 ? 1.042 : 1) : 0.64))
    c.drawImage(
      pic,
      round(w / 2 - pic.width * scale * cx),
      round(h * 0.44 - pic.height * scale * cy),
      round(pic.width * scale),
      round(pic.height * scale),
    )
  }
}

function path(ctx, points, color) {
  ctx.beginPath()
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1])
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}
function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(round(x), round(y), round(w), round(h))
}
// Many spirits can share a glow. Rasterize a small stamp once per color.
const glows = new Map()
function light(c, x, y, r, color) {
  let stamp = glows.get(color)
  if (!stamp) {
    stamp = document.createElement('canvas')
    stamp.width = stamp.height = 80
    const brush = stamp.getContext('2d')
    const gradient = brush.createRadialGradient(40, 40, 0, 40, 40, 40)
    gradient.addColorStop(0, color + '83')
    gradient.addColorStop(1, color + '00')
    brush.fillStyle = gradient
    brush.fillRect(0, 0, 80, 80)
    if (glows.size >= 48) glows.delete(glows.keys().next().value)
    glows.set(color, stamp)
  }
  c.drawImage(stamp, round(x - r), round(y - r), round(2 * r), round(2 * r))
}
function pixelBox(c, x, y, w, h, color) {
  rect(c, x + 4, y, w - 8, h, color)
  rect(c, x, y + 4, 4, h - 8, color)
  rect(c, x + w - 4, y + 4, 4, h - 8, color)
}
function words(c, value, x, y, size, color = 'white', align = 'center', border = 3) {
  c.font = size + 'px Jersey, monospace'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  c.lineWidth = border
  c.strokeStyle = '#1b0e26'
  if (border) c.strokeText(value, round(x), round(y + 1))
  c.fillStyle = color
  c.fillText(value, round(x), round(y))
}

function sprite(c, atlas, frame, x, y, h) {
  const im = props[atlas]?.[frame]
  if (!im) return
  const w = round((h * im.width) / im.height)
  c.drawImage(im, round(x - w / 2), round(y - h), w, round(h))
}
function resource(c, n, t) {
  const { x, y, type } = n
  const sparkle = 2 * Math.sin(t * 2 + x)
  if (type === 'chest') sprite(c, 'props', 3, x, y + 1, 51)
  if (type === 'wood') {
    const h = x === -240 ? 129 : 117
    sprite(c, 'props', 0, x, y + 2, h)
  }
  if (type === 'ore') {
    for (let i = -1; i <= 1; i++) {
      c.save()
      c.translate(x + 15 * i, y + 3)
      c.rotate(i * 0.43)
      const h = i === 0 ? 50 : 33
      path(c, [-11, 0, -11, -h + 15, -2, -h, 9, -h + 10, 11, 0], '#2d1a45')
      path(c, [-8, -4, -8, -h + 15, -2, -h + 6, 6, -h + 13, 8, -4], '#457ee7')
      path(c, [-8, -4, -8, -h + 15, -2, -h + 6, 0, -h + 10, -1, -6], '#9eeeff')
      rect(c, -5, -h + 12, 4, 5, '#fff8e4')
      c.restore()
    }
  }
  if (type === 'herb') {
    for (let i = -2; i <= 2; i++) {
      const h = 15 + 7 * Math.cos(i * 3 + x) + (i % 2) * 5
      rect(c, x + 9 * i, y - h, 5, h, '#1c5843')
      rect(c, x + 9 * i - 5, y - h, 11, 7, '#63d956')
      if (i % 2 === 0) {
        rect(c, x + 9 * i - 6, y - h - 7, 13, 9, '#ed4786')
        rect(c, x + 9 * i - 3, y - h - 10, 7, 7, '#ffe197')
      }
    }
  }
  if (type === 'shop' || type === 'forge') {
    const label = type === 'shop' ? 'Shop' : 'Forge'
    pixelBox(c, x - 43, y - 122, 86, 27, '#1b0f27e8')
    words(c, label, x, y - 107, 23, '#ffdf74')
    return
  }
  const h = { ore: 62, wood: 142, chest: 67, herb: 48 }[type]
  if (h) {
    const py = y - h - sparkle
    light(c, x, py, 17, '#ffec94')
    path(
      c,
      [
        x - 7,
        py,
        x - 2,
        py - 2,
        x,
        py - 9,
        x + 2,
        py - 2,
        x + 7,
        py,
        x + 2,
        py + 2,
        x,
        py + 8,
        x - 2,
        py + 2,
      ],
      '#fff7ad',
    )
  }
}

const petals = Array.from({ length: 68 }, (_, i) => ({
  x: Math.random() * 1520,
  y: Math.random() * 860,
  phase: i * 7.21,
  speed: 15 + Math.random() * 43,
  size: Math.random() * 0.85 + 0.36,
  near: i % 6 === 0,
}))
const colorOf = (kind) => roster[kind].color

export function drawTerrain(c, regions, buildings, collected, camera, platforms, t, mini = false) {
  paintScenery(c, regions, buildings, camera, platforms, mini)
  paintSupplies(c, regions, buildings, collected, camera, t, mini)
}
// The ladders are part of the cached terrain. Only the nearby use hint and
// the traveler need repainting as the camera follows a climb.
function ladder(c, rail, mini) {
  const { x, top, bottom } = rail
  const h = bottom - top
  if (mini) {
    rect(c, x - 15, top, 30, h, '#301732')
    for (const sx of [-11, 7]) rect(c, x + sx, top, 5, h, '#ffd583')
    for (let i = top; i < bottom; i += 31) rect(c, x - 10, i, 20, 7, '#efbd73')
    return
  }
  if (rail.rope) {
    rect(c, x - 5, top, 10, h, '#251530')
    rect(c, x - 3, top, 6, h, '#b06838')
    for (let i = top; i < bottom - 6; i += 8) {
      rect(c, x - 3, i, 4, 4, '#ffd885')
      rect(c, x + 1, i + 4, 2, 3, '#df8e41')
    }
    for (let i = bottom - 15; i > top; i -= 41) {
      rect(c, x - 8, i, 16, 10, '#341928')
      rect(c, x - 6, i + 2, 12, 5, '#dd8037')
      rect(c, x - 5, i + 2, 7, 2, '#ffd667')
    }
    return
  }
  const count = Math.round(h / 24)
  for (const side of [-1, 1]) {
    const l = x + side * 20
    rect(c, l - 5, top - 19, 10, h + 20, '#220f23')
    rect(c, l - 3, top - 17, 6, h + 18, '#a95b35')
    rect(c, l - 3, top - 15, 2, h + 14, '#f9b95b')
    for (let py = top; py < bottom; py += 8) rect(c, l - 2, py, 5, 3, '#602833')
    rect(c, l - 6, top - 20, 12, 9, '#381222')
    rect(c, l - 4, top - 18, 8, 4, '#ffcd64')
  }
  for (let j = 0; j < count; j++) {
    const py = round(top + ((j + 0.45) * h) / count)
    rect(c, x - 28, py - 4, 56, 11, '#291225')
    rect(c, x - 26, py - 2, 52, 6, '#b26137')
    rect(c, x - 25, py - 2, 50, 2, '#ffd078')
    for (const off of [-21, 19]) {
      rect(c, x + off - 2, py - 5, 6, 12, '#51202a')
      rect(c, x + off - 1, py - 4, 4, 3, '#eda755')
      rect(c, x + off - 1, py + 1, 4, 3, '#b45729')
    }
  }
}
function lantern(c, x, y, cold) {
  const tint = cold ? '#42f4ff' : '#ff9328'
  light(c, x, y, 41, tint)
  rect(c, x - 2, y - 44, 4, 34, '#2e1426')
  pixelBox(c, x - 12, y - 16, 24, 31, '#2b1427')
  pixelBox(c, x - 9, y - 12, 18, 24, cold ? '#1683bc' : '#e94a24')
  rect(c, x - 6, y - 10, 12, 20, tint)
  rect(c, x - 5, y - 7, 5, 14, '#fff3b7')
  for (const s of [-1, 1]) {
    rect(c, x - 9, y + s * 11, 18, 3, '#5a2a29')
    rect(c, x - 6, y + s * 16, 12, 2, '#ffca62')
  }
  rect(c, x - 2, y + 17, 4, 12, '#ad3835')
}
function crystal(c, x, y, h) {
  light(c, x, y - h * 0.6, h, '#165dad')
  for (let i = -1; i <= 1; i++) {
    c.save()
    c.translate(x + i * h * 0.16, y + 4)
    c.rotate(i * 0.42)
    const length = h * (1 - Math.abs(i) * 0.37)
    const w = round(length * 0.14)
    path(c, [-w, 0, -w, -length * 0.72, 1, -length, w, -length * 0.76, w, 0], '#153988')
    path(c, [-w + 2, -6, -w + 2, -length * 0.72, 1, -length, 0, -length * 0.61, 0, -4], '#24b9dd')
    path(c, [-w + 2, -length * 0.72, 1, -length, w - 1, -length * 0.76, 0, -length * 0.59], '#70fcff')
    rect(c, -w + 3, -length * 0.66, 3, length * 0.48, '#86f9ff')
    c.restore()
  }
}
// Apply the cave palette once per source texture, off the scrolling surface.
const caveArt = new WeakMap()
function caveTexture(source, cap, filter) {
  let image = caveArt.get(source)
  if (!image) {
    image = document.createElement('canvas')
    image.width = Math.min(cap, source.width)
    image.height = round((image.width * source.height) / source.width)
    const ctx = image.getContext('2d')
    ctx.filter = filter
    ctx.drawImage(source, 0, 0, image.width, image.height)
    caveArt.set(source, image)
  }
  return image
}
function backdropLedge(c, section, mini, bounds) {
  const [a, b, y] = section.path
  // Follow the broken edge of the cliff, leaving the cavern below visible.
  if (!bounds || (bounds.top < y + 165 && bounds.bottom > y - 125)) {
    c.save()
    c.beginPath()
    c.moveTo(a - 0.5, y - 125)
    c.lineTo(b + 0.5, y - 125)
    const count = mini ? 60 : 324
    for (let i = count - 1; i >= 0; i--) {
      const right = a - 0.5 + ((b - a + 1) * (i + 1)) / count
      const t = (i / count) * 324 + section.i * 42
      const depth =
        82 +
        4 *
          round(
            4 * Math.sin(t * 0.161) +
              2 * Math.sin(t * 0.45) +
              1.2 * Math.sin(t * 1.12) +
              8 * Math.pow(Math.max(0, Math.cos(t * 0.249)), 9),
          )
      c.lineTo(right, y + depth)
      c.lineTo(right - (b - a + 1) / count, y + depth)
    }
    c.closePath()
    c.clip()
    c.drawImage(terrain.pixels, a - 0.5, y - 113, b - a + 1, 389)
    const shade = c.createLinearGradient(0, y + 26, 0, y + 132)
    shade.addColorStop(0, '#1e102100')
    shade.addColorStop(1, '#140e2c')
    rect(c, a - 1, y + 26, b - a + 2, 126, shade)
    c.restore()
  }
  const [l, r, z] = section.lower
  if (bounds && bounds.bottom < z - 150) return
  if (!mini) {
    crystal(c, l + 62, z, 96)
    crystal(c, r - 48, z, 62)
  }
  c.save()
  const texture = mini
    ? terrain.pixels
    : caveTexture(terrain.pixels, 1050, 'hue-rotate(210deg) saturate(0.93) brightness(0.88)')
  c.drawImage(texture, l, z - 108, r - l, 371)
  c.restore()
  const deep = c.createLinearGradient(0, z + 24, 0, z + 239)
  deep.addColorStop(0, mini ? '#185699a1' : '#16122b00')
  deep.addColorStop(1, '#110e25')
  rect(c, l, z + 24, r - l, 231, deep)
  rect(c, l, z + 254, r - l, 850, '#110e25')
}

function paintScenery(c, regions, buildings, camera, platforms, mini, bounds) {
  if (!mini) {
    const shade = c.createLinearGradient(0, 544, 0, 981)
    shade.addColorStop(0, '#190e2a00')
    shade.addColorStop(0.3, '#140f2ff5')
    shade.addColorStop(0.59, '#132452cc')
    shade.addColorStop(1, '#18246700')
    rect(c, regions[0].a, 544, regions.length * 1080, 437, shade)
  }
  for (const section of regions) {
    for (const prop of section.props) {
      if (
        bounds &&
        (prop.y + 3 < bounds.top || prop.y - prop.h > bounds.bottom || Math.abs(prop.x - camera) > 850)
      )
        continue
      sprite(c, prop.atlas, prop.frame, prop.x, prop.y + 3, prop.h)
    }
  }
  for (const n of buildings) {
    if (!mini && Math.abs(n.x - camera) > 990) continue
    if (n.type === 'lookout') {
      platforms.push([n.x - 128, n.x + 128, n.y - 165, 1])
      for (const offset of [-93, 93]) {
        rect(c, n.x + offset - 7, n.y - 161, 14, 166, '#381c33')
        rect(c, n.x + offset - 4, n.y - 161, 5, 166, '#ad5441')
      }
    } else sprite(c, 'town', n.type === 'camp' ? 4 : 3, n.x, n.y + 2, n.type === 'camp' ? 140 : 176)
  }
  c.save()
  c.imageSmoothingEnabled = true
  if (terrain.pixels)
    for (const section of regions)
      if (!bounds || bounds.column === section.i) backdropLedge(c, section, mini, bounds)
  c.restore()
  for (const section of regions) {
    if (bounds && bounds.column !== section.i) continue
    for (const rail of section.ladders)
      if (!bounds || (rail.bottom + 24 > bounds.top && rail.top - 24 < bounds.bottom)) ladder(c, rail, mini)
    if (!mini) {
      const shaft = section.ladders[0]
      for (const y of [section.y, section.upper[2], section.lower[2]]) {
        const x = shaft.x - 53
        rect(c, x - 5, y - 108, 9, 112, '#2b1021')
        rect(c, x - 3, y - 104, 3, 103, '#ca6134')
        rect(c, x - 15, y - 112, 39, 8, '#2c1522')
        rect(c, x - 13, y - 112, 35, 3, '#f29b43')
        lantern(c, x + 12, y - 67, y > 800)
      }
      const [a, b, y] = section.upper
      for (let x = a + 75; x < b; x += 164) lantern(c, x, y + 94, false)
    }
  }
  if (island.pixels)
    for (const [a, b, y, type] of platforms) {
      if (!type || type === 3) continue
      if (bounds && (a > camera + 607 || b < camera - 607 || y + 150 < bounds.top || y - 60 > bounds.bottom))
        continue
      const w = (b - a) * (type === 2 ? 1.062 : 1.09),
        h = type === 2 ? 150 : Math.min(122, w * 0.4),
        left = (a + b - w) / 2
      c.save()
      c.imageSmoothingEnabled = true
      if (type === 2) {
        const im = island.pixels,
          end = Math.round(im.width * 0.23),
          cap = 118,
          top = y - h * 0.321
        c.drawImage(im, 0, 0, end, im.height, left, top, cap, h)
        const n = Math.ceil((w - 2 * cap) / 204),
          stride = (w - 2 * cap) / n
        for (let i = 0; i < n; i++)
          c.drawImage(
            im,
            end,
            0,
            im.width - end * 2,
            im.height,
            left + cap + i * stride - 0.55,
            top,
            stride + 1,
            h,
          )
        c.drawImage(im, im.width - end, 0, end, im.height, left + w - cap, top, cap, h)
      } else
        c.drawImage(
          y > 710 && !mini ? caveTexture(island.pixels, 480, 'hue-rotate(175deg)') : island.pixels,
          left,
          y - h * 0.321,
          w,
          h,
        )
      c.restore()
    }
}
// Workstations belong to the people who use them. They stay visible after a
// shift ends, and their lights and gardens change with the shared chronicle.
function districtDetails(c, area, camera, t, chapters, scroll) {
  const x = area.i * 1080
  const y = area.y
  if (Math.abs(x - camera) > 1360) return
  const ink = '#28172d'
  function pennant(at, base, tint, height = 120) {
    rect(c, at - 5, base - height, 9, height, ink)
    rect(c, at - 2, base - height, 3, height, '#ae5d35')
    rect(c, at - 7, base - height - 5, 13, 10, '#431a31')
    rect(c, at - 4, base - height - 7, 7, 8, '#ffd273')
    for (let k = 0; k < 12; k++) {
      const u = at + 3 + 4 * k,
        v = base - height + 9 + Math.sin(k * 0.42 - t * 3) * k * 0.48
      const h = 40 - k * 0.83
      rect(c, u, v, 4, h, ink)
      rect(c, u, v + 3, 4, h - 6, tint)
      rect(c, u, v + h - 7, 4, 3, '#ffbd65')
      if (k > 1 && k < 8) {
        const d = Math.abs(5 - k) * 2
        rect(c, u, v + 8 + d, 4, 16 - d * 2, '#ffe4a1')
      }
    }
  }
  function lilies(at, base, count) {
    for (let i = 0; i < count; i++) {
      const px = at + 19 * i,
        h = 21 + Math.sin(px) * 9
      const v = base - h
      const sway = Math.round(Math.sin(i + t * 1.8) * 2)
      rect(c, px - 2, base - h, 5, h, '#123d40')
      rect(c, px, base - h, 2, h, '#83b85a')
      rect(c, px - 9, v + 9, 9, 5, '#519661')
      rect(c, px + 2, v + 13, 7, 4, '#82ce76')
      for (let j = -1; j <= 1; j++) rect(c, px + sway + j * 5 - 3, v + Math.abs(j) * 3 - 7, 6, 10, '#fff7cd')
      rect(c, px + sway - 4, v, 9, 6, '#ffb6a9')
      rect(c, px + sway - 2, v - 2, 5, 5, '#ffcf3e')
    }
  }
  function hearth(at, base) {
    c.save()
    c.translate(at, base)
    rect(c, -24, -96, 38, 65, ink)
    rect(c, -19, -92, 28, 60, '#83444a')
    for (let j = 0; j < 4; j++) {
      rect(c, -22, -88 + j * 12, 32, 4, '#41243b')
      rect(c, -16 + (j % 2) * 13, -84 + j * 12, 4, 8, '#42273a')
    }
    rect(c, -30, -101, 50, 13, ink)
    rect(c, -26, -98, 42, 6, '#e4864b')
    pixelBox(c, -45, -54, 91, 54, ink)
    pixelBox(c, -40, -50, 81, 44, '#8c4e50')
    rect(c, -44, -53, 88, 6, '#ef9751')
    pixelBox(c, -29, -43, 58, 39, ink)
    const glow = Math.sin(t * 8) * 4
    light(c, 0, -24, 62 + glow, '#ff6723')
    for (let k = -2; k <= 2; k++) {
      const h = 16 + 12 * Math.sin(t * 7 + k * 13) + 6 * Math.cos(k)
      rect(c, k * 8 - 5, -10 - h, 11, h, '#ff632a')
      rect(c, k * 8 - 4, -9 - h * 0.62, 9, h * 0.62, '#ffe167')
    }
    for (let k = 0; k < 6; k++) {
      const p = (t * 0.37 + k / 6) % 1
      rect(c, -8 + Math.sin(t + 4 * p + k) * 9 + p * 16, -102 - 67 * p, 3, 4, p < 0.5 ? '#ffe282' : '#ff9957')
    }
    // Iron anvil on a split log.
    rect(c, -101, -33, 42, 34, ink)
    rect(c, -96, -32, 32, 29, '#a6532f')
    rect(c, -90, -28, 4, 24, '#5c3040')
    rect(c, -102, -13, 44, 7, ink)
    path(c, [-114, -56, -48, -56, -53, -37, -68, -37, -61, -27, -104, -27, -95, -40], ink)
    path(c, [-108, -52, -53, -52, -57, -42, -73, -42, -72, -36, -92, -36, -90, -43], '#7e7a90')
    rect(c, -107, -52, 55, 4, '#d9cbd3')
    rect(c, -79, -56, 23, 4, '#ffd275')
    c.restore()
  }
  if (y + scroll > -60 && y + scroll < 980) {
    if (!area.i) {
      hearth(354, y)
      const [l, , s] = area.platforms[1]
      lilies(l + 24, s, 3)
      const [, r, v] = area.platforms[2]
      pennant(r - 56, v, '#9a293e', 103)
      for (let i = 0; i < (chapters.bell || 0); i++) {
        const px = 226 + i * 55
        rect(c, px - 3, y - 166, 7, 166, ink)
        rect(c, px - 6, y - 166, 18, 5, '#ffca64')
        lantern(c, px + 6, y - 120, false)
      }
    } else if (area.town) {
      const forge = area.nodes[1].x,
        bed = area.nodes[3].x
      lilies(bed + (bed < forge ? -140 : 6), y, 2 + 2 * (chapters.lilies || 0))
      for (let i = 0; i < 4; i++) {
        const p = (i / 4 + t * 0.42) % 1
        rect(c, forge + 7 + p * 23 + Math.sin(t * 3 + i) * 8, y - 85 - 87 * p, 4, 4, '#ffc261')
      }
    } else if (area.district === 'garden') {
      for (const u of [-375, -200, -32, 128]) lilies(x + u, y, 5)
    } else if (area.district === 'watch' || area.boss) {
      const tint = area.boss ? '#a32138' : '#157a78'
      pennant(x - 304, y, tint, 176)
      pennant(x + 196, y, tint, 156)
    } else if (area.district === 'quarry') {
      hearth(x - 158, y)
    } else if (area.district === 'wild') {
      // Claw marks lead to the den. Paw prints follow the local herd.
      const den = area.residents[0].home
      for (let i = 0; i < 6; i++) {
        const at = den - 275 + i * 43,
          base = y - (i % 2) * 5
        rect(c, at - 5, base - 4, 10, 6, '#471e31')
        for (let k = -1; k <= 1; k++) rect(c, at + k * 5 - 2, base - 10 + Math.abs(k) * 2, 3, 4, '#5c2732')
      }
    }
    if (!area.town && (chapters.lilies || 0) > 1) lilies(x - 385, y, 3 * chapters.lilies)
    if (area.i > 0)
      for (let j = 0; j < (chapters.road || 0); j++) {
        const px = area.a + 62 + j * 56
        rect(c, px - 3, y - 126, 7, 126, ink)
        lantern(c, px, y - 82, false)
      }
  }
  if (area.town && area.lower[2] + scroll < 880 && area.lower[2] + scroll > 0) {
    const base = area.lower[2]
    for (let j = -1; j <= 1; j++) {
      const at = x + 112 * j
      rect(c, at - 5, base - 135, 11, 135, ink)
      rect(c, at - 2, base - 135, 4, 135, '#794351')
    }
    rect(c, x - 130, base - 137, 260, 16, ink)
    rect(c, x - 127, base - 135, 254, 6, '#9d6350')
    lantern(c, x + 58, base - 83, true)
  }
}

function paintSupplies(c, regions, buildings, collected, camera, t, mini, scroll = 0) {
  for (const region of regions)
    for (const n of region.nodes) {
      if (
        collected.has(n.id) ||
        (!mini && (Math.abs(n.x - camera) > 860 || n.y + scroll < -45 || n.y + scroll > 1010)) ||
        (mini && ['shop', 'forge'].includes(n.type))
      )
        continue
      resource(c, n, t)
    }
  for (const n of buildings) {
    if (mini || Math.abs(n.x - camera) > 890) continue
    const label = n.by + ' · ' + names[n.type]
    words(c, label, n.x, n.y - (n.type === 'camp' ? 152 : 203), 19, '#ffe99a')
  }
}

export function mapFigure(ctx, f, x, y, size) {
  const playable = f.key > 0 && f.skin < 0
  if (!playable && f.skin < 0 && !frames.idle[f.kind]) loadActions(f.kind)
  const tex = playable
    ? fighterSprite(f.kind, 'idle')
    : f.skin < 0
      ? frames.idle?.[f.kind]
      : f.skin >= 10
        ? props.beasts?.[f.skin - 10]
        : props.folk?.[f.skin]
  if (!tex) return
  const w = Math.round((size * tex.width) / tex.height)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.scale(f.face || 1, 1)
  ctx.drawImage(tex, Math.round(-w / 2), -size, w, size)
  ctx.restore()
}

const measurements = new Map()
document.fonts?.ready.then(() => measurements.clear())
function tagWidth(c, size, label) {
  const key = size + label
  if (measurements.has(key)) return measurements.get(key)
  if (measurements.size >= 512) measurements.clear()
  c.font = size + 'px Jersey,monospace'
  const w = c.measureText(label).width
  measurements.set(key, w)
  return w
}

export class Stage {
  constructor(canvas, options) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { desynchronized: true })
    this.options = options
    this.enter(0)
    this.shake = 0
    this.last = performance.now()
    this.resize()
    new ResizeObserver(() => this.resize()).observe(canvas)
    requestAnimationFrame((t) => this.draw(t))
  }
  resize() {
    const width = this.canvas.clientWidth,
      height = this.canvas.clientHeight
    if (!width || !height) return
    this.viewWidth = width
    const native = Math.min(devicePixelRatio, 2, 1620 / width, 1080 / height)
    const d = Math.min(native, Math.max(960 / width, native * (this.budget?.scale ?? 1)))
    this.canvas.width = round(width * d)
    this.canvas.height = round(height * d)
    this.vertical = limit(850 / height, 1, width < 700 ? 1.72 : 1.2)
    this.ratio = ((this.canvas.height / this.canvas.width) * 1440) / 810
  }
  enter(seed) {
    this.zone = 0
    this.map = new Landscape(seed)
    this.platforms = []
    this.camera = 0
    this.scrollY = 0
    this.collected = new Set()
    this.buildings = []
    this.fighters = new Map()
    this.shots = []
    this.effects = []
    this.stamp = 0
    this.resetPlayback()
  }
  resetPlayback() {
    this.follow = null
    this.displayClock = new DisplayClock()
    this.inbox = new FrameInbox()
    const prev = this.prediction
    this.prediction = new Prediction(this.map)
    this.prediction.seq = prev?.seq || 0
    this.playback = new Playback()
  }
  portrait(canvas, skin) {
    const c = canvas.getContext('2d')
    sprite(c, 'folk', skin, 45, 87, 84)
  }
  receive(packet, id, now = performance.now(), history = false) {
    if (packet.tick != null && this.playback?.latest >= packet.tick) return this.fighters.get(id)
    this.id = id
    const current = new Map()
    for (const [
      key,
      kind,
      name,
      x,
      y,
      face,
      state,
      damage,
      dead,
      inv,
      dashCd,
      specialCd,
      riseCd,
      trail,
      slow,
      warn,
      skin,
      level,
      boss,
      beast,
      charge,
      vx,
      vy,
      sideCd = 0,
      lowCd = 0,
      animation,
      ground,
      followTime = 0,
      tether = null,
    ] of packet.frames) {
      const prev = this.fighters.get(key)
      const moved = prev && prev.state !== 'dead' && Math.hypot(x - prev.x, y - prev.y) < 280
      current.set(key, {
        key,
        kind,
        name,
        x,
        y,
        face,
        state,
        damage,
        dead,
        inv,
        dashCd,
        specialCd,
        riseCd,
        trail,
        slow,
        warn,
        skin,
        level,
        boss,
        beast,
        charge,
        vx,
        vy,
        sideCd,
        lowCd,
        ground,
        followTime,
        tether,
        attack: unpackAttack(animation, state, charge),
        drawX: moved ? prev.drawX : x,
        drawY: moved ? prev.drawY : y,
        since: prev?.state === state ? prev.since : now,
        flash: prev?.flash || 0,
        wake: moved ? prev.wake : null,
      })
    }
    if (!this.fighters.size && current.has(id)) {
      this.camera = current.get(id).x
      this.scrollY = 546 - current.get(id).y
    }
    this.fighters = current
    this.shots = packet.shots
    if (packet.tick != null && this.playback) {
      this.playback.push(packet, current, now)
      if (history) return
      if (current.has(id) && packet.own)
        this.prediction.accept(current.get(id), packet, this.playback, this.buildings, now)
    }
    this.stamp = now
    this.late = packet.tick != null && this.playback && this.playback.now(now) - packet.tick > 15
    if (!document.hidden && !this.late) for (const e of packet.events) this.effect(e)
    return current.get(id)
  }
  add(type, x, y, life, options = {}) {
    if (Math.abs(x - this.camera) > 880 || y + this.scrollY < -220 || y + this.scrollY > 1060) return
    if (this.effects.length >= 260) {
      if (type === 'spark' || type === 'echo' || type === 'puff') return
      this.effects.splice(0, 32)
    }
    this.effects.push({ type, x, y, life, age: 0, ...options })
  }
  burst(x, y, color, n, speed = 240) {
    if (Math.abs(x - this.camera) > 880 || y + this.scrollY < -200 || y + this.scrollY > 1040) return
    n = Math.min(n, Math.max(0, (this.budget?.level ? 100 : 180) - this.effects.length))
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU,
        v = (0.1 + Math.random()) * speed
      this.add('spark', x, y, 0.2 + Math.random() * 0.36, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 85,
        size: 3 + Math.random() * 6,
        color: i % 3 ? color : '#fff9ce',
      })
    }
  }
  effect([type, key, a, b, c, d, e, big]) {
    const f = this.fighters.get(key)
    if (!f) return
    const color = colorOf(f.kind)
    if (type === 'combo') {
      if (key === this.id) this.chain = { hits: a, damage: b, at: performance.now() }
    } else if (type === 'hit') {
      const target = this.fighters.get(a)
      if (target) target.flash = performance.now() + 66
      this.burst(b, c, color, big ? 13 : 5, big ? 530 : 330)
      const [hitX, hitY] = contactPoint(f, b, c, e)
      this.add('impact', hitX, hitY, big ? 0.205 : 1 / 6, {
        kind: f.kind,
        angle: hitDirection(target?.vx || 0, target?.vy || 0, e),
        damage: d,
        big,
      })
      this.add('number', b + e * 31, c - 33, 0.64, { text: '+' + d + '%', color: '#ffed97' })
      if (key === this.id || a === this.id) this.shake = big ? 12 : 5
    } else if (type === 'guard' || type === 'parry' || type === 'burst') {
      this.add('ring', a, b, 0.33, { color: type === 'burst' ? color : '#99ffff' })
      if (type !== 'guard') {
        this.burst(a, b, color, 14, 490)
        if (type === 'parry')
          this.add('impact', a, b, 0.24, { kind: f.kind, angle: 0, damage: 0, parry: true })
        else this.add('burst', a, b, 0.27, { color, big: true })
        if (type === 'parry') this.add('number', a, b - 54, 0.54, { text: 'Parry!', color: '#88ffe9' })
      }
    } else if (type === 'swing') {
      if (['low', 'sweep', 'downPower'].includes(a)) this.burst(b, c - 12, color, 12, 320)
      if (smashes.has(a) && e > 0.66 && key === this.id) this.shake = 5
      if (a === 'rise') this.burst(b, c - 8, color, 14, 287)
    } else if (type === 'ko') {
      const involved = key === this.id || a === this.id
      if (!involved && (Math.abs(b - this.camera) > 760 || c + this.scrollY < 0 || c + this.scrollY > 890))
        return
      if (involved) this.shake = key === this.id ? 16 : 9
      const x = limit(b, this.camera - 680, this.camera + 680),
        y = limit(c, 30 - this.scrollY, 773 - this.scrollY)
      this.add('ko', x, y, 0.48, { color })
      this.burst(x, y, color, 52, 630)
      this.add(
        'number',
        limit(x, this.camera - 620, this.camera + 620),
        limit(y, 220 - this.scrollY, 610 - this.scrollY),
        1.05,
        {
          text: 'K.O.!',
          color: '#ffcf58',
          big: true,
        },
      )
    } else if (type === 'save') {
      this.add('ring', a, b, 0.26, { color: '#93ffdf' })
      this.burst(a, b, '#87ffea', 16, 230)
      this.add('number', a, b - 40, 0.54, { text: 'CAUGHT!', color: '#94ffe1' })
    } else if (type === 'jump' || type === 'land' || type === 'dash') {
      this.add('puff', a, b, 0.28, { color })
    } else if (type === 'swap' || type === 'spawn') {
      this.burst(a, b - 45, color, 20)
      this.add('ring', a, b - 45, 0.32, { color })
    }
  }
  landscape(c, t, near) {
    for (const p of petals) {
      if (p.near !== near) continue
      const phase = p.phase + t * 1.9
      const x = ((p.x + t * p.speed * 1.2 + Math.sin(phase) * 13 + 1520) % 1520) - 40
      const y = ((p.y + t * p.speed * 0.75 + Math.cos(phase) * 10 + 860) % 860) - 25
      c.save()
      c.translate(round(x), round(y))
      c.globalAlpha = 0.72
      if (this.zone === 0) {
        c.rotate(phase)
        c.scale(p.size * (near ? 1.4 : 1), p.size * Math.sin(phase))
        rect(c, -6, -2, 12, 4, p.phase % 2 > 1 ? '#f33927' : '#ff8543')
        rect(c, -2, -4, 6, 8, '#ff5930')
        rect(c, -4, -2, 4, 3, '#ffac62')
      } else {
        const color = this.zone === 1 ? '#79fff0' : '#ffc07f'
        c.globalAlpha = 0.5 + Math.sin(phase) * 0.4
        light(c, 0, 0, 8 * p.size, color)
        rect(c, -2, -2, 4, 4, color)
      }
      c.restore()
    }
  }
  floor(c, t) {
    const a = this.map.at(this.camera)
    this.zone = this.scrollY < -310 ? 1 : this.scrollY > 327 ? 2 : a.biome
    const sky = document.getElementById('sky')
    // Move the distant backdrop in whole pixels. Rewriting five CSS properties
    // on each frame invalidates all of the layers under the sky.
    const shift = round(-0.035 * this.viewWidth * Math.sin(this.camera / 1430))
    if (sky !== this.sky) {
      this.sky = sky
      this.skyShift = this.skyHeight = this.skyBlend = null
    }
    if (shift !== this.skyShift) {
      sky.style.transform = 'translate3d(' + shift + 'px,0,0) scale(1.08)'
      this.skyShift = shift
    }
    if (Math.abs(this.scrollY) > 105 && !sky.classList.contains('layers')) sky.classList.add('layers')
    const elevation = round(this.scrollY)
    if (elevation !== this.skyHeight) {
      this.skyHeight = elevation
      sky.style.setProperty('--clouds', limit((elevation - 110) / 438, 0, 1).toFixed(3))
      sky.style.setProperty('--depth', limit((-elevation - 75) / 335, 0, 1).toFixed(3))
      sky.style.setProperty('--horizon', round(limit(elevation * 0.051, -50, 50)) + 'px')
    }
    const delta = this.camera - a.i * 1080
    const blend = limit((Math.abs(delta) - 260) / 560, 0, 0.5)
    const neighbor = this.map.get(a.i + Math.sign(delta)).biome
    if ((a.biome || neighbor) && !sky.classList.contains('regions')) sky.classList.add('regions')
    const mix = a.biome === neighbor ? 0 : blend
    if (this.skyBlend !== mix || this.skyA !== a.biome || this.skyB !== neighbor) {
      this.skyBlend = mix
      this.skyA = a.biome
      this.skyB = neighbor
      for (let i = 1; i <= 2; i++) {
        document.getElementById('climate' + i).style.opacity =
          (a.biome === i ? 1 - mix : 0) + (neighbor === i ? mix : 0)
      }
    }
    if (
      !this.scenery ||
      this.scenery.map !== this.map ||
      this.scenery.land !== this.buildings ||
      this.scenery.revision !== sceneryVersion
    )
      this.scenery = new Scenery(this.map, this.buildings, sceneryVersion)
    let strip = this.strip
    if (!strip || strip.area !== a || strip.land !== this.buildings) {
      const regions = this.map.nearby(this.camera)
      this.platforms = regions.flatMap((s) => s.platforms)
      for (const n of this.buildings)
        if (n.type === 'lookout' && Math.abs(n.x - this.camera) < 1700)
          this.platforms.push([n.x - 128, n.x + 128, n.y - 165, 1])
      strip = this.strip = { area: a, regions, land: this.buildings }
    }
    this.scenery.draw(c, this.camera, this.scrollY, paintScenery)
    for (const region of strip.regions)
      districtDetails(c, region, this.camera, t, this.chronicle || {}, this.scrollY)
    paintSupplies(c, strip.regions, this.buildings, this.collected, this.camera, t, false, this.scrollY)
  }
  tether(c, f) {
    const [x, y] = f.tether
    const dx = f.x - x,
      dy = f.y - y,
      length = Math.hypot(dx, dy)
    if (length < 4) return
    const p = length / tetherLength,
      active = length >= catchDistance
    const tint = p > 0.78 ? '#ff6c5d' : active ? '#ffda64' : '#a1f9ff'
    c.save()
    c.translate(x, y - 50)
    c.rotate(Math.atan2(dy, dx))
    // Only the outgoing arc is visible. It has no collision with bystanders.
    c.fillStyle = tint + '48'
    c.fillRect(0, -3, length, 6)
    c.fillStyle = tint
    c.fillRect(0, -1, length, 2)
    for (let i = 1; i < 12; i++) rect(c, (tetherLength * i) / 12, -3, 3, 6, tint)
    c.beginPath()
    c.arc(0, 0, tetherLength, -0.235, 0.235)
    c.strokeStyle = tint
    c.lineWidth = 5
    c.stroke()
    for (const a of [-1, 1])
      path(c, [tetherLength - 20, a * 15, tetherLength - 6, a * 5, tetherLength - 6, a * 25], tint)
    c.restore()
    if (f.key === this.id) {
      const msg = f.dashCd > 0 ? 'STEER BACK' : active ? 'SHIFT / CATCH' : 'HOLD BACK'
      const tx = f.x,
        ty = f.y + 38
      pixelBox(c, tx - 116, ty - 21, 232, 46, '#190e29ed')
      words(c, msg, tx - 103, ty - 2, 23, tint, 'left', 1)
      words(
        c,
        Math.max(0, Math.ceil((tetherLength - length) / 20)) + ' m',
        tx + 100,
        ty - 2,
        22,
        '#fff4ce',
        'right',
        1,
      )
      rect(c, tx - 106, ty + 15, 212, 4, '#634054')
      rect(c, tx - 106, ty + 15, 212 * limit(p, 0, 1), 4, tint)
    }
  }
  fighter(c, f, time) {
    const { key, kind, state, face, drawX: x, drawY: y } = f
    const scale = f.boss ? 1.55 : 1
    const phase = time * 0.0044 + key * 20.25
    const h = stature(f)
    const sample = actionFrame(f)
    const pose = sample?.pose || neutralPose(f)
    const tex = texture(artIndex(f), pose)
    if (!tex) return
    let ground
    for (const platform of this.platforms) {
      const [left, right, foot] = platform
      if (x > left - 12 && x < right + 12 && foot >= y - 5 && (!ground || foot < ground[2])) ground = platform
    }
    if (ground) {
      const size = limit(1 - (ground[2] - y) / 390, 0.3, 1)
      c.beginPath()
      c.ellipse(x, ground[2] + 2, size * 44 * scale, size * 6 * scale, 0, 0, TAU)
      c.fillStyle = '#270f29a3'
      c.fill()
    }
    if (
      (state === 'dash' || (f.trail && state !== 'idle' && state !== 'ready') || state === 'hurt') &&
      time - this.last < 65
    ) {
      const color = trails[f.trail].color || colorOf(kind)
      if (state === 'dash') {
        this.add('echo', x, y, 0.14, { face, tex, h: poseInfo(f, pose).h, color })
      }
      if (f.trail) this.burst(x, y - 44, color, 1, 85)
    }
    if (state === 'parry' || state === 'charge') {
      const col = state === 'charge' ? colorOf(kind) : '#77fff4',
        q = (f.charge || 0) / 100
      light(c, x, y - 50, 89 + q * 56, col)
      c.save()
      c.translate(x, y - 50)
      c.rotate(time * 0.005)
      for (let i = 0; i < 3; i++) {
        c.rotate(TAU / 3)
        c.beginPath()
        c.arc(0, 0, 64 + q * 17, 0, 1.2 + q * 0.9)
        c.lineWidth = 4 + q * 4
        c.strokeStyle = col
        c.stroke()
        rect(c, 61 + q * 17, -4, 8, 8, '#fff8df')
      }
      c.restore()
      if (state === 'charge' && time - this.last < 50) this.burst(x, y - 40, col, 2, 100 + q * 250)
    }
    const actor = this.fighters.get(key)
    if (state === 'hurt' && f.vx * f.vx + f.vy * f.vy > 970 * 970 && !this.options.hitboxes) {
      const prev = actor.wake
      const gap = this.budget?.level ? 48 : 28
      if (prev) {
        const dx = x - prev.x,
          dy = y - prev.y
        const distance = Math.hypot(dx, dy)
        if (distance > gap && distance < 200 && this.effects.length < 150) {
          const n = Math.min(3, Math.floor(distance / gap))
          const angle = Math.atan2(dy, dx)
          for (let i = 0; i < n; i++)
            this.add('wake', prev.x + (dx * i) / n, prev.y + (dy * i) / n - h * 0.44, 0.29, {
              angle,
              large: f.vx * f.vx + f.vy * f.vy > 1600 * 1600,
            })
          prev.x = x
          prev.y = y
        } else if (distance >= 200) actor.wake = null
      } else actor.wake = { x, y }
    } else actor.wake = null
    if (f.level >= 6) {
      if (f.level >= 9) {
        const tint = f.level >= 14 ? '#ffbd45' : '#82faff'
        for (let j = 0; j < 3; j++) {
          const angle = phase * 0.25 + j * 2.094
          const xx = x + Math.sin(angle) * h * 0.61,
            yy = y - h * 0.65 + Math.cos(angle) * h * 0.39
          const size = limit(f.level * 0.7, 5, 13)
          light(c, xx, yy, size * 2.4, tint)
          path(c, [xx - size * 0.55, yy, xx, yy - size, xx + size * 0.55, yy, xx, yy + size], '#441c52')
          path(
            c,
            [xx - size * 0.36, yy, xx, yy - size * 0.76, xx + size * 0.36, yy, xx, yy + size * 0.76],
            tint,
          )
          rect(c, xx - 1, yy - 3, 2, 4, '#fffecb')
        }
      }
      const tint = f.level > 14 ? '#ffc940' : f.level > 9 ? '#ce65ff' : '#68e6ff'
      light(c, x, y - h * 0.45, h * 0.7, tint)
      for (let j = 0; j < Math.min(18, f.level); j++) {
        const q = (time * 0.00055 + j * 0.19) % 1
        c.globalAlpha = Math.sin(q * Math.PI) * 0.85
        rect(c, x + Math.sin(phase * 0.47 + j * 1.3) * h * 0.5, y - h * q, 3, 6, tint)
      }
      c.globalAlpha = 1
    }
    if (f.warn > 0 || f.boss) light(c, x, y - h * 0.5, h * 0.86, '#ff351d')
    if (f.slow) light(c, x, y - h * 0.5, h * 0.7, '#11ebdd')
    c.save()
    c.translate(x, y)
    spriteAction(c, f, time, this.options.hitboxes, sample)
    c.restore()
    if (f.warn > 0) {
      words(c, '!', x + face * 52, y - h + 15, 43, '#ffdc46', 'center', 5)
    }
    if (f.inv > 200) {
      c.strokeStyle = '#ffeea1c9'
      c.lineWidth = 2
      c.beginPath()
      c.arc(x, y - h * 0.5, h * 0.62, 0, TAU)
      c.stroke()
    }
    if (f.boss) this.burst(x - 50 + Math.random() * 100, y - 12, '#ff8452', 1, 130)
  }
  tags(c, order) {
    const occupied = []
    for (const actor of order) {
      if (actor.key < 0 && !actor.boss) continue
      const h = stature(actor)
      occupied.push({ x: actor.drawX, top: actor.drawY - h, bottom: actor.drawY, w: h * 0.75 })
    }
    for (const f of order) {
      if (Math.abs(f.drawX - this.camera) > 734 || f.drawY + this.scrollY > 890) continue
      const me = f.key === this.id
      const boss = f.boss
      const h = stature(f)
      const vertical = this.vertical ?? 1
      const scale = limit(this.ratio, 0.84, 1.26) * vertical
      const damage = f.damage + '%'
      const name = f.name
      const color = me ? '#ffdb63' : f.key < 0 ? colorOf(f.kind) : '#70f7d5'
      const bot = f.key < 0
      const nameW = tagWidth(c, 22, name)
      const numW = tagWidth(c, 23, damage)
      const label = (boss ? '★ ' : '') + 'Lv.' + f.level
      const levelW = bot ? label.length * 7 + 6 : 0
      const w = round(27 + nameW + numW + levelW)
      const x = f.drawX
      const above = limit(f.drawY - h - (me ? 34 : 29) * vertical, 20 - this.scrollY, 735 - this.scrollY)
      const free = clearLabelY(x, above, w * scale, vertical, occupied)
      if (free < 16 * vertical - this.scrollY && !me) continue
      const y = Math.max(free, 16 * vertical - this.scrollY)
      occupied.push({ x, top: y - 14 * vertical, bottom: y + (me ? 26 : 14) * vertical, w: w * scale })
      c.save()
      c.translate(round(x), round(y))
      c.scale(scale, vertical)
      pixelBox(c, -w / 2, -14, w, 28, '#1c1028e8')
      let start = -w / 2 + 9
      if (bot) {
        words(c, label, start, 1, 17, f.level > 9 ? '#ffc948' : '#dbc6dc', 'left', 0)
        start += levelW
      }
      words(c, name, start, 1, 22, color, 'left', 0)
      const numColor = f.damage >= 90 ? '#ff5f56' : f.damage >= 50 ? '#ff9b57' : '#fff8df'
      words(c, damage, w / 2 - 9, 1, 23, numColor, 'right', 0)
      if (me) {
        const offset = round(Math.sin(performance.now() * 0.006))
        path(c, [-11, 14 + offset, 11, 14 + offset, 0, 26 + offset], '#240e26')
        path(c, [-8, 15 + offset, 8, 15 + offset, 0, 23 + offset], '#ffda4b')
      }
      c.restore()
    }
  }
  shot(c, [, kind, x, y, face, type, life, delay, radius, owner, vy, vx], time) {
    c.save()
    c.translate(x, y)
    c.scale(face, 1)
    const color = colorOf(kind)
    const live = shotTrace(type, radius, life, delay, kind, vx, vy)
    if (!live.length) c.globalAlpha = 0.53
    const gear = type === 'intake' || type === 'return' || (type === 'bounce' && kind === 0)
    const custom = hasGear(type, kind)
    if (!gear && !custom)
      for (const stroke of live) {
        const weight = ['mine', 'trap', 'pulse', 'well', 'vortex'].includes(type)
        capsule(c, stroke, color + (weight ? '31' : '78'))
        if (weight) {
          c.beginPath()
          c.arc(0, 0, stroke[4] - 1, 0, TAU)
          c.strokeStyle = color
          c.lineWidth = 2
          c.stroke()
        }
      }
    c.save()
    light(c, 0, 0, 57, color)
    if (custom) gearShot(c, type, radius, life, time, vx, vy, live)
    else if (gear) drawLizardShot(c, type, time, life, vy, vx)
    else if (type === 'storm') {
      if (delay > 0) {
        const q = 1 - Math.min(delay / 530, 1)
        light(c, 0, 40, 54 * q, color)
        rect(c, -51, 41, 102, 5, color)
        rect(c, -q * 49, 37, q * 98, 4, '#fffbc1')
        path(c, [-11, -62, 0, -44, 11, -62], color)
      } else {
        const shift = Math.sin(time * 0.075) * 25
        light(c, 0, -92, 160, color)
        for (const width of [25, 10])
          path(
            c,
            [
              width + shift,
              -401,
              -width + shift,
              -240,
              width * 1.5,
              -258,
              -width * 0.3,
              -105,
              width,
              -111,
              -6,
              44,
              -width,
              -135,
              -width * 1.75,
              -116,
              -width * 0.65,
              -208,
              -2 * width + shift,
              -198,
              -width + shift,
              -401,
            ],
            width > 12 ? color : '#fbfdff',
          )
        for (let i = -2; i <= 2; i++)
          path(c, [0, 44, 33 * i, 8 - Math.abs(i) * 14, 11 * i, 44], i % 2 ? color : '#fff6b1')
      }
    } else if (type === 'pulse') {
      if (delay > 0) {
        c.restore()
        c.restore()
        return
      }
      light(c, 0, 0, radius, color)
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.arc(0, 0, radius * (1 - i * 0.14), 0, TAU)
        c.lineWidth = i === 0 ? 8 : 3
        c.strokeStyle = i === 1 ? '#fffac9' : color
        c.stroke()
      }
      for (let i = 0; i < 12; i++) {
        c.rotate(TAU / 12)
        rect(c, radius - 3, -4, 15, 8, '#ffffff')
      }
    } else if (type === 'hook') {
      const f = this.fighters.get(owner)
      if (f) {
        const dx = (f.drawX - x) * face,
          dy = f.drawY - 48 - y
        const len = Math.hypot(dx, dy)
        c.rotate(Math.atan2(-dy, -dx))
        rect(c, -len, -5, len, 10, color)
        rect(c, -len, -2, len, 3, '#fffad0')
        for (let j = 21; j < len; j += 22) rect(c, -j, -7, 6, 14, '#fff9b9')
      }
      path(c, [-32, -23, 27, 0, -32, 23, -10, 0], color)
      path(c, [-22, -14, 22, 0, -22, 14, 0, 0], '#fffaf4')
    } else if (type === 'beam') {
      c.rotate(Math.atan2(vy, Math.abs(vx)))
      const h = 7 + 7 * Math.min(1, life / 85)
      path(
        c,
        [
          -radius,
          -6,
          -radius + 25,
          -h,
          radius - 14,
          -h,
          radius,
          0,
          radius - 14,
          h,
          -radius + 25,
          h,
          -radius,
          6,
        ],
        color,
      )
      rect(c, -radius, -4, 2 * radius - 4, 8, '#fcffde')
      for (let x = -radius + 27; x < radius - 35; x += 68) rect(c, x, -h - 2, 4, 2 * h + 4, '#fff9b9')
    } else if (type === 'rush' || type === 'blink') {
      const w = type === 'rush' ? 129 : radius
      for (let i = -2; i <= 2; i++) {
        const shift = Math.sin(time * 0.036 + i * 14) * 22
        path(
          c,
          [
            -w + shift,
            12 * i,
            (type === 'rush' ? 20 : w) + shift,
            10 * i - 7,
            (type === 'rush' ? 42 : w) + shift,
            9 * i + 3,
          ],
          i % 2 ? color : '#fffce2',
        )
      }
      if (type === 'rush') {
        c.beginPath()
        c.arc(-23, 0, 68, -1.29, 1.29)
        c.lineWidth = 12
        c.strokeStyle = color
        c.stroke()
      }
    } else if (type === 'spout') {
      const h = Math.max(16, Math.min(258, 445 - life))
      path(c, [-32, h, -18, 0, 0, -56, 24, 0, 32, h], color)
      path(c, [-20, h, -12, 2, 0, -56, 1, 3, -10, h], '#fffbc5')
      for (let i = 20; i < h; i += 42) rect(c, -30, i, 60, 6, '#ffffff')
    } else if (type === 'lance' || type === 'fan' || type === 'snake') {
      c.rotate(Math.atan2(vy, Math.abs(vx)))
      if (type === 'lance') c.scale(1.52, 1.33)
      path(c, [-83, -3, -7, -7, -21, -21, 29, 0, -21, 21, -7, 7, -83, 3], color)
      path(c, [-70, 0, -6, -4, -10, -12, 22, 0, -10, 12, -6, 4], '#fffbe8')
    } else if (type === 'orbit' || type === 'seek' || type === 'slug' || type === 'bounce') {
      if (type === 'seek' || type === 'slug') {
        c.rotate(Math.atan2(vy, Math.abs(vx)))
        for (let j = -2; j <= 2; j++)
          rect(c, -65 + Math.sin(time * 0.05 + 3 * j) * 16, j * 6, 63, 6, j % 2 ? color : '#ffffdf')
      }
      if (type === 'orbit') c.scale(0.72, 0.72)
      c.rotate(time * 0.009)
      const n = type === 'slug' ? 5 : 8
      for (let j = 0; j < n; j++) {
        c.rotate(TAU / n)
        path(c, [4, -12, 19, -16, 35, 0, 16, 12, 2, 9], color)
      }
      pixelBox(c, -14, -14, 28, 28, '#fff9c4')
      rect(c, -7, -7, 14, 14, '#ffffff')
    } else if (type === 'vortex' || type === 'mist' || type === 'well') {
      const size = type === 'mist' ? 47 : Math.min(181, 60 + life * 0.23)
      c.scale(1, type === 'mist' || live.length ? 1 : 0.56)
      light(c, 0, 0, size, color)
      c.rotate(time * 0.011)
      for (let i = 0; i < 6; i++) {
        c.rotate(TAU / 6)
        const radius = (i % 2 ? 1 : 0.68) * size
        c.beginPath()
        c.arc(0, 0, radius, 0, 1.24)
        c.lineWidth = i % 2 ? 5 : 9
        c.strokeStyle = i % 2 ? color : '#eaffff'
        c.stroke()
        rect(c, radius - 5, -5, 11, 11, '#ffffff')
      }
    } else if (type === 'mine' || type === 'trap') {
      light(c, 0, 2, 42 + Math.sin(time * 0.012) * 14, color)
      for (let i = -2; i <= 2; i++) {
        const u = Math.abs(i) * 8
        path(
          c,
          [i * 10 - 12, 20, i * 10 + 6, -27 + u + Math.sin(time * 0.018 + i) * 8, i * 10 + 12, 20],
          i % 2 ? color : '#ffdd66',
        )
      }
      rect(c, -32, 20, 64, 4, '#ffc939')
    } else if (type === 'rain') {
      if (delay) c.globalAlpha = 0.45
      path(c, [-10, -40, 0, -72, 11, -45, 0, 45], color)
      path(c, [-4, -37, 3, -52, 3, 19, 0, 40], '#fffbe8')
    } else if (type === 'quake' || type === 'wave') {
      for (let i = 0; i < 4; i++) {
        const q = i * -26,
          h = 126 - i * 22 + Math.sin(time * 0.04) * 11
        path(c, [q - 20, 23, q + 32, -h, q + 25, 23], '#52265a')
        path(c, [q - 12, 23, q + 32, -h, q + 10, 2], color)
        path(c, [q + 7, -h * 0.53, q + 32, -h, q + 17, -h * 0.27], '#fff2ac')
      }
    } else if (kind === 3) {
      path(c, [-36, -4, 19, -5, 30, 0, -14, 6, -8, 1], '#89eaff')
      rect(c, -17, 0, 35, 2, '#fffefa')
    } else {
      const r = kind === 2 ? 24 : 17
      for (let i = 0; i < 9; i++) {
        const dh = 3 * (i - 4)
        const len = 40 + Math.sin(i + time * 0.024) * 14
        rect(c, -len, dh, len, 5, i % 2 ? color : '#fff1a5')
      }
      c.rotate(time * 0.01)
      pixelBox(c, -r, -r, r * 2, r * 2, color)
      pixelBox(c, -r * 0.68, -r * 0.68, r * 1.36, r * 1.36, kind === 2 ? '#befff8' : '#ffce19')
      rect(c, -7, -7, 14, 14, 'white')
    }
    c.restore()
    if (this.options.hitboxes) {
      c.globalAlpha = 1
      zones(c, live, '#ff426d')
    }
    c.restore()
  }
  fx(c, fx) {
    const { type, x, y, color, age, life } = fx
    const t = age / life
    c.save()
    c.globalAlpha = limit((1 - t) * 2, 0, 1)
    c.translate(x, y)
    if (type === 'impact') {
      impact(c, fx.kind, fx.angle, t, fx.damage, fx.big, fx.parry)
    } else if (type === 'wake') {
      wakePuff(c, t, fx.angle, fx.large)
    } else if (type === 'spark') {
      const size = fx.size * (1 - t)
      rect(c, age * fx.vx, age * fx.vy + age * age * 440, size, size, color)
    } else if (type === 'number') {
      c.rotate(-0.09)
      words(c, fx.text, 0, -75 * t, fx.big ? 67 : 31, color, 'center', 5)
    } else if (type === 'echo') {
      c.globalAlpha = 0.28 * (1 - t)
      c.scale(fx.face, 1)
      const w = (fx.tex.width / fx.tex.height) * fx.h
      if (fx.tex.rigHeight) drawRig(c, fx.tex, 0, 0, fx.h)
      else c.drawImage(fx.tex, -w / 2, -fx.h, w, fx.h)
    } else if (type === 'burst' || type === 'ko') {
      if (type === 'ko') c.scale(2.6, 2.6)
      const n = fx.big ? 1.38 : 1
      c.scale(n, n)
      c.rotate(t * 0.3)
      for (let j = 0; j < 9; j++) {
        c.rotate(TAU / 9)
        const len = (j % 2 ? 80 : 58) * (0.45 + t)
        path(c, [-11, 0, 0, len, 13, 6], color)
        path(c, [-7, 3, 0, len * 0.83, 7, 2], '#fffcc4')
      }
    } else if (type === 'ring' || type === 'puff') {
      c.strokeStyle = type === 'ring' ? color : '#fff2c8'
      c.lineWidth = 5 * (1 - t)
      c.beginPath()
      c.ellipse(0, 0, 17 + 68 * t, type === 'ring' ? 17 + 68 * t : 3 + 10 * t, 0, 0, TAU)
      c.stroke()
    }
    c.restore()
  }
  draw(time) {
    const start = performance.now()
    this.readInput?.()
    this.budget ??= new FrameBudget()
    if (this.budget.sample(time - this.last, this.paintCost)) this.resize()
    const c = this.ctx
    c.setTransform(this.canvas.width / 1440, 0, 0, this.canvas.height / 810, 0, 0)
    c.clearRect(0, 0, 1440, 810)
    c.imageSmoothingEnabled = false
    const elapsedFrame = Math.max(0, (time - this.last) / 1000)
    if (elapsedFrame > 0.45) {
      this.effects.length = 0
      this.shake = 0
      this.follow = null
    }
    const dt = Math.min(elapsedFrame, 0.05)
    c.save()
    if (this.options.shake && this.shake > 0.3)
      c.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake)
    this.shake *= Math.pow(0.79, dt * 60)
    this.landscape(c, time / 1000, false)
    const now = this.displayClock.sample(time, start)
    const clock = this.playback.sample(now)
    const local = this.fighters.get(this.id)
    const self = local && this.prediction.sample(local, now)
    c.save()
    if (self && !self.dead) {
      const prior = this.follow
      const elapsed = prior ? (now - prior.time) / 1000 : dt
      this.camera = followCamera(this.camera, prior?.x, self.x, elapsed)
      // Keep small hops in frame without bouncing the horizon. Follow sustained
      // climbs, falls and landings with enough lead to see the next foothold.
      const moving = self.state === 'climb'
      const desired = moving
        ? 454 - self.y
        : self.ground >= 0
          ? 546 - self.y
          : limit(this.scrollY, 324 - self.y, 553 - self.y)
      this.scrollY = followCamera(this.scrollY, prior?.y, desired, elapsed, moving ? 10 : 8)
      this.follow = { x: self.x, y: desired, time: now }
    } else this.follow = null
    c.translate(round(720 - this.camera), round(this.scrollY))
    this.floor(c, time / 1000)
    const alive = []
    for (const f of this.fighters.values()) {
      if (f.dead || f === local || Math.abs(f.x - this.camera) > 1060) continue
      const displayed = remotePose(f, clock)
      if (
        Math.abs(displayed.x - this.camera) < 845 &&
        displayed.y + this.scrollY > -5 &&
        displayed.y + this.scrollY < 975
      )
        alive.push(displayed)
    }
    if (self && !self.dead) alive.push(self)
    for (const fx of this.effects)
      if (fx.type === 'wake' && fx.age < fx.life && Math.abs(fx.x - this.camera) < 900) this.fx(c, fx)
    for (const f of alive) {
      const received = this.fighters.get(f.key)
      received.drawX = f.drawX = f.x
      received.drawY = f.drawY = f.y
      received.displayState = f.state
      received.displayMove = f.attack?.move || ''
      if (f.tether) this.tether(c, f)
      this.fighter(c, f, time)
    }
    if (self) refineScenery()
    for (const shot of drawShots(clock, this.shots)) {
      if (Math.abs(shot[2] - this.camera) < 1150) this.shot(c, shot, time)
    }
    let kept = 0
    for (const effect of this.effects) {
      effect.age += elapsedFrame
      if (effect.age > effect.life) continue
      if (effect.type !== 'wake' && Math.abs(effect.x - this.camera) < 900) this.fx(c, effect)
      this.effects[kept++] = effect
    }
    this.effects.length = kept
    if (self && !self.dead && self.ground >= 0) {
      const rail = ladderAt(this.map.at(self.x), self.x, self.y)
      if (rail) {
        const area = this.map.at(self.x)
        const hint = !ladderAt(area, self.x, round(self.y), -1)
          ? 'S  ↓'
          : !ladderAt(area, self.x, round(self.y), 1)
            ? 'W  ↑'
            : 'W ↑   S ↓'
        pixelBox(c, rail.x - 52, self.y + 15, 104, 29, '#261333ed')
        words(c, hint, rail.x, self.y + 30, 20, '#ffde7e')
      }
    }
    this.tags(c, alive.reverse())
    c.restore()
    this.landscape(c, time / 1000, true)
    if (this.chain && time - this.chain.at < 1050 && !self?.dead) {
      const age = Math.max(0, time - this.chain.at)
      c.save()
      c.translate(63, 240)
      c.rotate(-0.075)
      const pop = 1 + 0.27 * Math.max(0, 1 - age / 170)
      c.scale(pop * limit(this.ratio, 0.75, 1.4), pop)
      c.globalAlpha = limit((1050 - age) / 250, 0, 1)
      const label = this.chain.hits + ' HITS'
      words(c, label, 0, 4, 61, '#df5c36', 'left', 9)
      words(c, label, 0, -1, 61, '#ffdf80', 'left', 4)
      words(c, this.chain.damage + '% damage', 3, 40, 28, '#ffffff', 'left', 5)
      c.restore()
    }
    c.restore()
    this.paintCost = performance.now() - start
    this.last = time
    requestAnimationFrame((t) => this.draw(t))
  }
}
const posesFallback = {
  wind: 'ready',
  guard: 'ready',
  upper: 'air',
  plunge: 'air',
  kick: 'strike',
  reverse: 'strike',
  low: 'strike',
  reel: 'hurt',
  step: 'idle',
}
function texture(k, pose) {
  if (k >= heroArt) return fighterSprite(k - heroArt, 'idle')
  loadActions(k)
  return frames[pose]?.[k] || frames[posesFallback[pose]]?.[k] || frames.idle?.[k]
}

function capsule(c, [x1, y1, x2, y2, r], color, width = 1) {
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.strokeStyle = color
  c.lineWidth = 2 * r * width
  c.beginPath()
  c.moveTo(x1, y1)
  c.lineTo(x2, y2)
  if (x1 === x2 && y1 === y2) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x1, y1, c.lineWidth * 0.5, 0, TAU)
    c.fill()
  } else c.stroke()
}
function zones(c, shapes, color) {
  if (!shapes.length) return
  // A single fill keeps the silhouette visible where several traces overlap.
  c.save()
  c.lineWidth = 1.65
  c.fillStyle = color + '26'
  c.strokeStyle = color
  c.beginPath()
  for (const [x, y, b, d, r] of shapes) {
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(d - y, b - x))
    c.moveTo(0, r)
    c.arc(0, 0, r, Math.PI / 2, Math.PI * 1.5)
    c.arc(Math.hypot(b - x, d - y), 0, r, -Math.PI / 2, Math.PI / 2)
    c.closePath()
    c.restore()
  }
  c.fill()
  c.stroke()
  c.restore()
}
// Each mark is drawn in the coordinates of one live contact segment. Disjoint
// contacts stay separate, so a gap between two prongs is also a visible gap.
function drawWeapon(c, sample, color) {
  const { strokes, shape, t } = sample
  const white = '#fff6d9'
  const ink = '#24122d'
  for (let i = 0; i < strokes.length; i++) {
    const seg = strokes[i]
    const [ax, ay, bx, by, radius] = seg
    const len = Math.hypot(bx - ax, by - ay)
    const r = radius * 0.86
    const head = i === (shape === 'ribbon' || shape === 'maul' ? strokes.length - 1 : 0)
    if (head) light(c, bx, by, r * 2.1, color)
    c.save()
    c.translate(ax, ay)
    c.rotate(Math.atan2(by - ay, bx - ax))
    const line = (r, fill) => capsule(c, [0, 0, len, 0, r], fill)
    const ring = (x, y, size, width, fill) => {
      c.beginPath()
      c.arc(x, y, size, 0, TAU)
      c.lineWidth = width
      c.strokeStyle = fill
      c.stroke()
    }
    if (shape === 'maul') {
      if (head) {
        path(
          c,
          [-r, 0, -r * 0.72, -r, len + r * 0.55, -r, len + r * 0.96, 0, len + r * 0.55, r, -r * 0.72, r],
          ink,
        )
        path(
          c,
          [
            -r * 0.82,
            0,
            -r * 0.54,
            -r * 0.82,
            len + r * 0.45,
            -r * 0.82,
            len + r * 0.7,
            0,
            len + r * 0.45,
            r * 0.82,
            -r * 0.54,
            r * 0.82,
          ],
          color,
        )
        path(
          c,
          [-r * 0.54, -r * 0.82, len + r * 0.42, -r * 0.82, len + r * 0.25, -r * 0.41, -r * 0.59, -r * 0.45],
          white,
        )
        rect(c, -r * 0.46, -r * 0.4, len + r * 0.91, r * 1.05, '#382346')
        rect(c, -r * 0.46, -r * 0.3, len + r * 0.91, r * 0.53, '#61405f')
        for (const x of [-1, len - 5]) {
          rect(c, x - 2, -r * 0.88, 11, r * 1.76, ink)
          rect(c, x, -r * 0.83, 7, r * 1.65, '#b5572e')
          rect(c, x, -r * 0.76, 6, r * 1.19, '#ffbc4c')
          rect(c, x, -r * 0.71, 6, 5, white)
          rect(c, x + 2, -1, 3, 3, ink)
        }
        c.translate(len * 0.5, 0)
        for (const [size, fill] of [
          [0.85, ink],
          [0.72, '#ffc358'],
          [0.53, ink],
          [0.4, color],
        ]) {
          const d = r * size
          path(c, [-d, 0, 0, -d, d, 0, 0, d], fill)
        }
        path(c, [-r * 0.29, 0, 0, -r * 0.37, r * 0.18, -r * 0.12, 0, 0], white)
      } else {
        line(8, ink)
        line(5, '#d38c4d')
        line(2, white)
      }
    } else if (shape === 'lance') {
      if (!i) {
        line(6, ink)
        line(3, '#ae5034')
        rect(c, 2, -3, len - 27, 2, color)
        const base = Math.max(0, len - 43)
        const half = r * 1.18
        path(c, [base - 3, 0, base + 8, -half, len + r, 0, base + 8, half], ink)
        path(c, [base, 0, base + 9, 2 - half, len + r - 5, 0, base + 9, half - 2], white)
        path(c, [base, 0, len + r - 5, 0, base + 9, half - 2], '#c47553')
        path(c, [base + 2, 0, base + 9, -4, len - 9, 0, base + 9, 4], color)
        for (let k = 0; k < 3; k++) {
          rect(c, base - 6 - 6 * k, -5, 4, 10, '#ffad32')
          rect(c, base - 6 - 6 * k, -4, 4, 3, white)
        }
      }
    } else if (shape === 'fist') {
      line(r * 0.42, color)
      path(
        c,
        [
          len - r,
          -r * 0.4,
          len - r * 0.3,
          -r,
          len + r * 0.65,
          -r,
          len + r,
          -r * 0.45,
          len + r,
          r * 0.42,
          len + r * 0.6,
          r,
          len - r * 0.6,
          r,
          len - r,
          r * 0.5,
        ],
        color,
      )
      path(
        c,
        [
          len - r * 0.25,
          -r * 0.76,
          len + r * 0.55,
          -r * 0.76,
          len + r * 0.8,
          -r * 0.25,
          len + r * 0.56,
          r * 0.33,
          len + 0.2 * r,
          -0.41 * r,
        ],
        white,
      )
      for (let j = 0; j < 3; j++) {
        c.fillStyle = white
        c.fillRect(len - r * 0.22, r * (j * 0.36 - 0.3), r * 0.5, 2)
      }
    } else if (shape === 'orbit') {
      line(r * 0.53, color)
      const x = len * 0.5
      c.translate(x, 0)
      c.rotate(t * TAU)
      ring(0, 0, r, 5, color)
      ring(0, 0, r * 0.74, 2, white)
      path(c, [-r * 0.5, 0, 0, -r * 0.8, r * 0.5, 0, 0, r * 0.8], white)
    } else if (shape === 'ribbon') {
      line(r * 0.72, ink)
      line(r * 0.54, color)
      line(r * 0.13, white)
      ring(0, 0, r * 0.45, 2, '#ffe4a6')
      if (head) {
        path(c, [len - r * 1.9, -r, len + r, 0, len - r * 1.9, r, len - r, 0], ink)
        path(
          c,
          [len - r * 1.45, -r * 0.7, len + r * 0.66, 0, len - r * 1.45, r * 0.7, len - r * 0.7, 0],
          white,
        )
        path(c, [len - r, 0, len + r * 0.66, 0, len - r * 1.45, r * 0.7], color)
      }
    } else {
      path(c, [0, 0, len * 0.46, -r * 0.62, len * 0.88, -r * 0.77, len + r, 0, len * 0.5, r * 0.23], color)
      path(c, [len * 0.28, -r * 0.13, len * 0.85, -r * 0.49, len + r, 0], white)
      if (shape === 'talon')
        path(c, [len - r * 0.2, -r * 0.48, len + 0.76 * r, 0.18 * r, len - 0.3 * r, r], white)
    }
    c.restore()
  }
}

const sparks = new Set(['silk', 'frill', 'thruster'])
function drawSignature(c, sample, color) {
  const { weapon, strokes, t } = sample
  const ink = '#221329',
    shine = '#fffadd',
    brass = '#ffbf54'
  const edge = sparks.has(weapon)
  // Ink the union before filling it. Crossed blades and open fans keep a
  // single silhouette. The faint outer band marks the exact contact radius.
  if (!edge) {
    for (const mark of strokes) capsule(c, mark, ink, 0.97)
  }
  let tip = strokes[0],
    longest = 0
  for (let i = 0; i < strokes.length; i++) {
    const seg = strokes[i]
    const [x, y, u, v, w] = seg
    const d = u * u + v * v
    if (d > longest) {
      tip = seg
      longest = d
    }
    const len = Math.hypot(u - x, v - y)
    c.save()
    c.translate(x, y)
    c.rotate(Math.atan2(v - y, u - x))
    const r = w * 0.79
    const band = (size, tint) => capsule(c, [0, 0, len, 0, r * size], tint)
    if (!len) {
      band(1, color)
      if (weapon === 'stone') {
        path(c, [-r * 0.89, 0, -r * 0.36, -r * 0.91, r * 0.41, -r * 0.78, 0, 0], shine)
      } else {
        rect(c, -r * 0.57, -r * 0.61, 0.52 * r, 0.25 * r, shine)
        if (w > 15) rect(c, -r * 0.61, -r * 0.34, 0.2 * r, 0.19 * r, shine)
      }
    } else if (weapon === 'fork' && i % 4 === 2) {
      path(c, [-r, 0, 0, -r, len, -r, len + r * 1.87, 0, len, r, 0, r], '#dbe9ff')
      path(c, [-r, 0, len + r * 1.87, 0, len, r, 0, r], '#7b84ab')
      path(c, [0, -r, len, -r, len + r * 1.5, 0, len, -r * 0.68, 0, -r * 0.6], shine)
      path(c, [0, -r * 0.18, len * 0.82, 0, 0, r * 0.18], brass)
    } else if (weapon === 'arrow' && i % 5 !== 0) {
      const feather = i % 5 === 2 || i % 5 === 4
      path(c, [-r, 0, len * 0.18, -r, len * 0.79, -r, len + r, 0, len * 0.35, r], feather ? color : shine)
      path(c, [0, 0, len, 0, len * 0.4, r], feather ? '#5386ce' : color)
    } else if (edge) {
      const a = 0.27
      path(
        c,
        [
          -r * 0.5,
          0,
          len * a,
          -r,
          len * 0.81,
          -r * 0.75,
          len + r * 1.12,
          0,
          len * 0.47,
          r * 0.9,
          0,
          r * 0.46,
        ],
        color,
      )
      path(c, [0, -r * 0.21, len * 0.49, -r * 0.7, len + r * 0.85, 0, len * 0.33, r * 0.28], shine)
      if (weapon === 'thruster') {
        path(
          c,
          [
            len * 0.16,
            r * 0.15,
            len * 0.37,
            r * 0.95,
            len * 0.52,
            r * 0.21,
            len * 0.63,
            r * 0.7,
            len,
            r * 0.02,
          ],
          brass,
        )
      }
    } else {
      const thick = r > 10
      const wood = weapon === 'arrow' && !thick
      path(
        c,
        [
          -r * 0.8,
          0,
          -r * 0.34,
          -r,
          len + r * 0.31,
          -r,
          len + r * 0.87,
          -r * 0.29,
          len + r * 0.74,
          r * 0.71,
          len,
          r,
          -r * 0.53,
          r * 0.83,
        ],
        wood ? '#b85926' : color,
      )
      path(
        c,
        [
          -r * 0.5,
          -r * 0.18,
          -r * 0.28,
          -r * 0.8,
          len + r * 0.36,
          -r * 0.8,
          len + r * 0.6,
          -r * 0.52,
          len * 0.27,
          -r * 0.25,
        ],
        wood ? brass : shine,
      )
      path(
        c,
        [-r * 0.46, r * 0.34, len + r * 0.61, 0, len + r * 0.42, r * 0.63, len, r, -r * 0.48, r * 0.64],
        '#30133675',
      )
      if (thick) {
        rect(c, 2, -r - 1, 3, r * 2, ink)
        rect(c, len - 6, -r - 1, 4, 2 * r, brass)
        rect(c, len * 0.5 - 2, -2, 5, 5, shine)
      } else if (wood) {
        for (let j = 7; j < len - 4; j += 21) rect(c, j, -r, 4, r * 2, brass)
      }
    }
    c.restore()
  }
  const [, , x, y, r] = tip
  const gleam = 3 + Math.sin(Math.PI * t) * 5
  light(c, x, y, r + 13, color)
  rect(c, x - gleam, y - 1, 2 * gleam, 2, shine)
  rect(c, x - 1, y - gleam, 2, 2 * gleam, shine)
}

function drawStrokes(c, sample, kind) {
  const { strokes, move, t } = sample
  if (!strokes.length) return
  const color = colorOf(kind)
  c.save()
  const [ax, ay, bx, by, r] = strokes[0]
  const a = Math.atan2(by - ay, bx - ax)
  const len = Math.hypot(by - ay, bx - ax)
  const burst = smashes.has(move) || move === 'jab3' || move === 'rise'
  // The bright core follows the leading edge. The translucent width is active.
  for (let j = strokes.length - 1; j >= 0; j--) {
    capsule(c, strokes[j], color + (j ? '38' : '55'))
  }
  if (sample.weapon || sample.shape) {
    if (sample.weapon) drawSignature(c, sample, color)
    else drawWeapon(c, sample, color)
    c.restore()
    return
  }
  if (strokes.length >= 3) {
    const [, , x2, y2, w2] = strokes[2]
    c.beginPath()
    c.moveTo(x2, y2)
    c.quadraticCurveTo(strokes[1][2] * 1.06, strokes[1][3] - 2, bx, by)
    c.strokeStyle = color
    c.lineCap = 'round'
    c.lineWidth = w2 * 1.32
    c.stroke()
    c.strokeStyle = '#fff8dc'
    c.lineWidth = r * 0.33
    c.stroke()
  }
  if (
    strokes.length >= 3 &&
    (move === 'rise' || move === 'upTilt' || move === 'upPower' || move === 'upAir' || move === 'forwardAir')
  ) {
    const [, , lastX, lastY] = strokes[2]
    const dx = lastX - bx,
      dy = lastY - by
    for (let i = 1; i <= 4; i++) {
      const u = i / 5
      const xx = bx + dx * u * 1.36,
        yy = by + dy * u * 1.36
      const w = (1 - u) * (burst ? 5 : 4)
      path(
        c,
        [xx - w * 0.6, yy, xx, yy - w * 2.7, xx + w * 0.6, yy, xx, yy + w * 2.7],
        i % 2 ? color : '#fffada',
      )
    }
  }
  c.translate(ax, ay)
  c.rotate(a)
  const lightTip = len + r * 0.7
  const w = burst ? r * 0.78 : r * 0.58
  path(
    c,
    [-2, -1, len * 0.56, -w * 0.84, len, -w * 0.53, lightTip, 0, len * 0.94, w * 0.75, len * 0.45, w * 0.4],
    color,
  )
  path(c, [4, 0, len * 0.65, -w * 0.34, lightTip, 0, len * 0.77, w * 0.31, len * 0.43, w * 0.13], '#fffbd5')
  if (roster[kind].discipline.weapon === 'fork' && move === 'side') {
    for (let j = 3; j < len - 9; j += 20) {
      c.beginPath()
      c.ellipse(j, 0, 13, j % 3 === 0 ? 5 : 8, 0, 0, TAU)
      c.strokeStyle = '#fff8d5'
      c.lineWidth = 3
      c.stroke()
    }
  }
  c.translate(len, 0)
  light(c, 0, 0, r * (burst ? 2.6 : 1.73), color)
  c.rotate(t * 2.1)
  const q = r * (burst ? 1 : 0.68)
  path(
    c,
    [
      -q,
      0,
      -q * 0.25,
      -q * 0.2,
      0,
      -q,
      q * 0.2,
      -q * 0.27,
      q,
      0,
      q * 0.23,
      q * 0.24,
      0,
      q,
      -q * 0.24,
      q * 0.17,
    ],
    '#fffde8',
  )
  c.restore()
}

function drawRig(c, sprite, x, y, height) {
  const unit = height / sprite.rigHeight
  const width = round(sprite.width * unit)
  c.drawImage(
    sprite,
    round(x - width * 0.5),
    round(y - unit * sprite.baseline),
    width,
    round(sprite.height * unit),
  )
}

function spriteAction(c, f, time, debug, sample = actionFrame(f)) {
  const k = artIndex(f)
  const age = (time - f.since) / 1000
  const posed = sample || poseInfo(f, neutralPose(f))
  const pose = posed.pose
  const h = posed.h
  const tex = texture(k, pose)
  if (!tex) return
  const climbing = f.state === 'climb'
  const stride = pose === 'run' && !sample && f.state === 'run'
  const cycle = age * (7 + Math.abs(f.vx) / 76)
  const phase = time * 0.0044 + f.key * 20.25
  const idle = pose === 'idle'
  let offsetY = k >= heroArt ? 0 : idle ? Math.sin(phase) * 1.75 : stride ? -Math.abs(Math.sin(cycle)) * 7 : 0
  if (climbing) offsetY = Math.sin((f.y * Math.PI) / 24) * 3
  const side =
    k >= heroArt
      ? 0.5
      : pose === 'reverse'
        ? 0.63
        : pose === 'strike' || pose === 'kick' || pose === 'low'
          ? 0.41
          : pose === 'run'
            ? 0.54
            : 0.5
  const width = Math.round((h * tex.width) / tex.height)
  const dw = Math.min(width, stature(f) * 1.91)
  const dx = round(-dw * side + posed.dx)
  const dy = round(-h + posed.dy + offsetY)
  c.save()
  c.scale(f.face, 1)
  if (climbing) {
    c.translate(Math.sin((f.y * Math.PI) / 48) * 4, 0)
    c.rotate(0.048 * Math.cos((f.y * Math.PI) / 48))
  }
  const gear = sample?.weaponPose ?? sample?.bladePose ?? sample
  const parts = gear?.parts?.length
  if (f.state === 'guard' && !debug) guardOrb(c, f.kind, stature(f))
  if (parts && k >= heroArt && !debug) swingTrail(c, gear, f.kind)
  if (parts) strikeArt(c, gear, f.kind, false)
  else if (sample && !sample.lizard) drawStrokes(c, sample, f.kind)
  if (f.inv > 0 && Math.floor(time / 77) % 2) c.globalAlpha = 0.62
  if (f.flash > time) c.filter = 'brightness(3.6)'
  else if (f.warn > 0) c.filter = 'brightness(1.44) saturate(1.7)'
  let sprite = tex
  if (k >= heroArt && idle && !sample)
    sprite = fighterSprite(k - heroArt, pose, restFrame(k - heroArt, time, f.key))
  else if (
    sample?.sideStep != null &&
    k >= heroArt &&
    !sample.bladePose &&
    !sample.weaponPose &&
    !sample.joints
  )
    sprite = fighterSprite(k - heroArt, 'side', sample.sideStep)
  else if (sample?.step != null && k >= heroArt)
    sprite = fighterSprite(k - heroArt, pose, sample.step, sample)
  else if (k >= heroArt && pose === 'evade')
    sprite = fighterSprite(k - heroArt, pose, limit(round(age * 40), 0, 6))
  else if (k >= heroArt && pose === 'air' && !climbing)
    sprite = fighterSprite(k - heroArt, pose, limit(round(f.vy / 210), -4, 4))
  else if (stride && k >= heroArt)
    sprite = fighterSprite(k - heroArt, 'run', Math.floor(cycle * (f.kind === 7 ? 1.71 : 1.33)) % 12)
  else if (k >= heroArt) sprite = fighterSprite(k - heroArt, pose)
  else if (stride && Math.sin(cycle) < -0.28) sprite = frames.step?.[k] || frames.wind?.[k] || tex
  if (!sample?.roll) {
    if (k >= heroArt) drawRig(c, sprite, posed.dx, dy + h, h)
    else if (sprite === tex) c.drawImage(sprite, dx, dy, dw, round(h))
    else {
      const sw = round((h * sprite.width) / sprite.height)
      c.drawImage(sprite, round(-sw * 0.53), dy, sw, round(h))
    }
  }
  if (parts) strikeArt(c, gear, f.kind, true)
  if (k === heroArt) drawLizard(c, f, posed, time, dy, sprite)
  else if (k > heroArt && sample) equipment(c, f.kind, posed, f, time)
  c.filter = 'none'
  c.globalAlpha = 1
  if (debug) {
    zones(c, [body(f, sample)], '#4efcf8')
    zones(c, posed.strokes, '#ff426d')
  }
  c.restore()
}

function previewViews(stage, sequence) {
  const views = sequence.map(([row, shots, target]) => {
    const f = stage.receive({ frames: [row], events: [], shots }, 1)
    const sample = actionFrame(f)
    const h = stature(f)
    let l = f.x - h * 0.72,
      r = f.x + h * 0.72,
      top = f.y - h * 1.19,
      bottom = f.y + 6
    function include(x, y, face, strokes) {
      for (const [a, b, c, d, w] of strokes) {
        l = Math.min(l, x + a * face - w, x + c * face - w)
        r = Math.max(r, x + a * face + w, x + c * face + w)
        top = Math.min(top, y + b - w, y + d - w)
        bottom = Math.max(bottom, y + b + w, y + d + w)
      }
    }
    if (sample)
      include(f.x, f.y, f.face, sample.weaponPose?.strokes ?? sample.bladePose?.strokes ?? sample.strokes)
    if (f.kind === 2 && f.attack?.grip && target) {
      const height = roster[target[1]].height
      top = Math.min(top, target[4] - height - 12)
      l = Math.min(l, target[3] - height * 0.61)
      r = Math.max(r, target[3] + height * 0.61)
    }
    for (const [, k, x, y, face, type, life, delay, radius, , vy, vx] of shots) {
      include(x, y, face, shotTrace(type, radius, life, delay, k, vx, vy))
    }
    return {
      l,
      r,
      top,
      bottom,
      x: f.x,
      y: f.y - h * 0.48,
      equipment: !!(sample?.bladePose || sample?.weaponPose),
    }
  })
  stage.fighters.clear()
  return views
}

function previewCamera(stage, sequence) {
  const views = previewViews(stage, sequence)
  const min = (key) => Math.min(...views.map((v) => v[key]))
  const max = (key) => Math.max(...views.map((v) => v[key]))
  const l = min('l'),
    r = max('r'),
    top = min('top'),
    bottom = max('bottom')
  const span = Math.max(...views.map((v) => v.bottom - v.top))
  // Reserve the top and bottom strips for the state and playback controls.
  // Follow airborne movement instead of fitting the whole jump in one shot.
  const scale = Math.min(1.44, 760 / (r - l), Math.max(1.05, 184 / (bottom - top)), 184 / span)
  const half = 94 / scale
  return views.map((v) => ({
    scale,
    centerX: (l + r) * 0.5,
    centerY:
      bottom - top <= 2 * half
        ? (top + bottom) * 0.5
        : limit(limit(v.y, top + half, bottom - half), v.bottom - half, v.top + half),
  }))
}

export function movePreview(canvas, kind, move, settings, sequence, toggleRival) {
  const stage = Object.create(Stage.prototype)
  stage.options = settings
  stage.fighters = new Map()
  stage.stamp = performance.now()
  const box = canvas.parentElement
  canvas.width = 820
  canvas.height = 300
  const ctx = canvas.getContext('2d')
  let raf,
    start = performance.now(),
    last = -1,
    paused = false,
    debug = null
  // Fit the real simulation into the window with one scale for bodies,
  // projectiles and displacement. Follow only when the action outgrows it.
  const camera = previewCamera(stage, sequence)
  canvas.dataset.preview = move
  canvas.art = fighterSprite(kind, 'idle')
  box.classList.add('demo')
  box.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const strip = document.createElement('div')
  strip.className = 'demoControls'
  strip.innerHTML =
    '<button type="button" class="playDemo">Pause</button><input aria-label="Move frame" class="scrub" type="range" min="0" value="0" max="' +
    (sequence.length - 1) +
    '"><span class="frameNum"></span>'
  const status = document.createElement('div')
  status.className = 'demoStatus'
  status.innerHTML =
    '<span>' +
    roster[kind].name +
    '</span><span class="timing"></span><button type="button" class="sparDemo">Rival</button><button type="button" class="debugDemo">V · Hitboxes</button>'
  const rivalButton = status.querySelector('.sparDemo')
  rivalButton.setAttribute('aria-pressed', String(!!sequence[0][2]))
  rivalButton.title = 'Show or hide a practice opponent'
  rivalButton.onclick = toggleRival
  box.append(status, strip)
  const slider = strip.querySelector('.scrub')
  const frameNum = strip.querySelector('.frameNum')
  const play = strip.querySelector('.playDemo')
  const timing = status.querySelector('.timing')
  const show = status.querySelector('.debugDemo')
  const pause = (b) => {
    paused = b
    play.textContent = b ? 'Play' : 'Pause'
    start = performance.now() - Number(slider.value) / 0.024
  }
  play.onclick = () => pause(!paused)
  slider.oninput = () => pause(true)
  show.onclick = () => {
    settings.hitboxes = !settings.hitboxes
    localStorage.setItem('hitboxes', settings.hitboxes ? '1' : '0')
    document.getElementById('hitboxKey').hidden = !settings.hitboxes
  }
  const frame = (time) => {
    if (!canvas.isConnected) return
    const tick = Math.max(0, Math.floor((time - start) * 0.024)) % (sequence.length + 11)
    const i = paused ? Number(slider.value) : Math.min(sequence.length - 1, tick)
    if (last !== i || debug !== settings.hitboxes) {
      debug = settings.hitboxes
      const [entry, shots, target, lock, landing] = sequence[i]
      const f = stage.receive({ frames: target ? [entry, target] : [entry], events: [], shots }, 1)
      const rival = stage.fighters.get(2)
      f.drawX = f.x
      f.drawY = f.y
      const action = actionFrame(f)
      const live =
        !!action?.strokes.length ||
        shots.some(
          ([, k, , , , type, life, delay, r, , vy, vx]) => shotTrace(type, r, life, delay, k, vx, vy).length,
        )
      timing.textContent = live
        ? 'Active'
        : f.attack?.charging
          ? 'Charging'
          : action?.part === 0
            ? 'Windup'
            : action || shots.length
              ? 'Recovery'
              : 'Ready'
      if (landing) timing.textContent = 'Landing ' + landing + 'f'
      else if (lock && !live && (!action || action.part === 3)) timing.textContent = 'Recovery ' + lock + 'f'
      if (f.attack?.grip) timing.textContent = f.attack.grip === 'pummel' ? 'Pummel' : 'Throw'
      if (rival) {
        rivalButton.textContent = 'Rival ' + rival.damage + '%'
        if (rival.damage > (sequence[i - 1]?.[2]?.[7] ?? 0)) timing.textContent = 'Hit'
      }
      timing.classList.toggle('activeHit', live)
      show.setAttribute('aria-pressed', String(debug))
      slider.value = String(i)
      frameNum.textContent = i + 1 + ' / ' + sequence.length
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.save()
      ctx.imageSmoothingEnabled = false
      const { scale, centerX, centerY } = camera[i]
      ctx.translate(410, 148)
      ctx.scale(scale, scale)
      ctx.translate(-centerX, -centerY)
      const [origin] = sequence[0]
      // The starting mark stays in world space, even during a teleport.
      const foot = origin[4]
      rect(ctx, origin[3] - 24, foot + 5, 48, 3, '#ffdf9077')
      for (let col = -13; col <= 13; col++) rect(ctx, origin[3] + col * 64, foot + 6, 2, 6, '#ffdf9060')
      for (let j = Math.max(0, i - 16); j < i; j += 2) {
        const [prior] = sequence[j]
        rect(ctx, prior[3] - 2, prior[4] - 42, 5, 5, roster[kind].color + '8c')
      }
      if (rival) {
        ctx.save()
        ctx.translate(rival.x, rival.y)
        ctx.globalAlpha = 0.68
        if (i > 0 && target[7] !== sequence[i - 1][2][7]) rival.flash = time + 1
        spriteAction(ctx, rival, time, debug)
        ctx.restore()
      }
      ctx.translate(f.x, f.y)
      ctx.beginPath()
      ctx.ellipse(0, 3, 43, 4, 0, 0, TAU)
      ctx.fillStyle = '#180d2880'
      ctx.fill()
      spriteAction(ctx, f, time, debug)
      ctx.translate(-f.x, -f.y)
      for (const shot of shots) stage.shot(ctx, shot, time)
      if (rival && !debug) previewContact(ctx, sequence, i, kind)
      ctx.restore()
      canvas.dataset.frame = i
      last = i
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return () => {
    cancelAnimationFrame(raf)
    strip.remove()
    status.remove()
    box.classList.remove('demo')
    delete canvas.dataset.preview
  }
}

// Reserve the raised blade or the fighter held overhead. Follow the feet
// through a vault without shrinking both fighters to fit the entire jump.
function attackCamera(stage, clip, maxScale, carrying) {
  const views = previewViews(stage, clip)
  if (!carrying && !views.some((v) => v.equipment)) return
  const l = Math.min(...views.map((v) => v.l)),
    r = Math.max(...views.map((v) => v.r))
  const top = Math.min(...views.map((v, i) => v.top - clip[i][0][4]))
  const bottom = Math.max(...views.map((v, i) => v.bottom - clip[i][0][4]))
  const scale = Math.min(maxScale, 421 / (r - l), 231 / (bottom - top))
  return { scale, x: 230 - ((l + r) * scale) / 2, y: 132 - ((bottom + top) * scale) / 2 }
}

// One clock for the eight previews. Match the scale across each row of
// fighters and pan only when the lead fighter would leave the card.
export function comparisonPlayer(ctx, clip, move, kind) {
  const stage = Object.create(Stage.prototype)
  Object.assign(stage, { fighters: new Map(), options: {}, stamp: 0, effects: [] })
  const color = roster[kind].color
  const baseScale =
    {
      rise: kind === 0 ? 0.72 : 0.62,
      held: 0.76,
      side: 0.82,
      follow: 0.64,
      power: 0.75,
      upPower: 0.65,
      upAir: 0.73,
      upTilt: 0.8,
      dive: 0.78,
      low: 0.86,
      downPower: 0.84,
    }[move] ?? 0.93
  const carrying = kind === 2 && clip.some(([a]) => a[25]?.[5])
  const framing = (kind === 1 || kind === 4 || carrying) && attackCamera(stage, clip, baseScale, carrying)
  const scale = framing?.scale ?? baseScale
  const initial = clip[0][0][4]
  const inAir = aerials.has(move)
  const floor = inAir ? clip.at(-1)[0][4] : initial
  const start =
    move === 'special' && kind === 0
      ? 94
      : move === 'side'
        ? [109, 104, 269, 126, 77, 117, 89, 85][kind]
        : move === 'backAir'
          ? 278
          : move === 'held'
            ? 99
            : move === 'rise'
              ? 183
              : move === 'low' && kind === 7
                ? 230
                : move === 'follow'
                  ? 72
                  : move === 'power'
                    ? 115
                    : 151
  ctx.imageSmoothingEnabled = false
  return (index, debug) => {
    const i = Math.min(index, clip.length - 1)
    const [hero, shots, target] = clip[i],
      time = 1000 + (i * 1000) / 60
    const f = stage.receive({ frames: [hero, target], shots, events: [] }, 1)
    const rival = stage.fighters.get(2)
    const left =
      framing?.x ?? start + Math.min(0, 325 - start - f.x * scale) + Math.max(0, 85 - start - f.x * scale)
    const ground = framing
      ? framing.y + (initial - f.y) * scale
      : (inAir
          ? (move === 'dive' ? 144 : move === 'upAir' ? 220 : 189) - Math.max(0, (f.y - initial) * scale)
          : move === 'downPower'
            ? 196
            : move === 'power'
              ? 208
              : move === 'low' || move === 'forwardAir'
                ? 216
                : 234) + Math.max(0, (initial - f.y) * scale - 105)
    ctx.clearRect(0, 0, 460, 265)
    ctx.save()
    ctx.translate(Math.round(left), Math.round(ground))
    ctx.scale(scale, scale)
    ctx.translate(0, -initial)
    rect(ctx, -2200, floor + 4, 4400, 2, '#efc89788')
    for (let x = -14; x < 36; x++) rect(ctx, x * 72, floor + 6, 2, 6, '#e3ae9580')
    rect(ctx, -8, floor + 3, 16, 5, color)
    for (let n = Math.max(0, i - 15); n < i; n += 2) {
      const [a, q] = clip[n]
      rect(ctx, a[3], a[4] - 46, 5, 5, color + '98')
      if (q[0] && kind === 0 && move === 'side') rect(ctx, q[0][2], q[0][3], 4, 4, color)
    }
    for (const actor of [rival, f]) {
      ctx.save()
      actor.drawX = actor.x
      actor.drawY = actor.y
      actor.since = 1000
      ctx.translate(actor.x, actor.y)
      if (actor === rival) ctx.globalAlpha = 0.65
      ctx.fillStyle = '#150d20b3'
      ctx.beginPath()
      ctx.ellipse(0, inAir ? floor - actor.y + 4 : 4, 41, 6, 0, 0, TAU)
      ctx.fill()
      spriteAction(ctx, actor, time, debug)
      ctx.restore()
    }
    stage.options.hitboxes = debug
    for (const shot of shots) stage.shot(ctx, shot, time)
    if (!debug) previewContact(ctx, clip, i, kind)
    ctx.restore()
    return target[7]
  }
}
