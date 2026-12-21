// Optional build tool. The game ships with the results and needs no image libraries at runtime.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { writeFile, rename } from 'node:fs/promises'
import { arrivalSheet, actionSheet } from '../public/sheets.js'
import { heroArt as residentCells } from '../public/motion.js'
const sharp = createRequire(import.meta.url)('sharp')
const art = new URL('../public/art/', import.meta.url)
const sources = new Map()

async function source(name) {
  if (!sources.has(name)) {
    const file = name + (name.startsWith('motion') ? '.webp' : '.png')
    sources.set(
      name,
      sharp(fileURLToPath(new URL(file, art)))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true }),
    )
  }
  return sources.get(name)
}
async function cell({ source: name, box: [x, y, w, h], threshold }, [left, top, width, height]) {
  const { data, info } = await source(name)
  const crop = await sharp(data, { raw: info })
    .extract({ left: x, top: y, width: w, height: h })
    .raw()
    .toBuffer()
  if (threshold) {
    for (let i = 3; i < crop.length; i += 4) crop[i] = crop[i] < threshold ? 0 : 255
  }
  const input = await sharp(crop, { raw: { width: w, height: h, channels: 4 } })
    .resize(width, height, { fit: 'fill' })
    .raw()
    .toBuffer()
  if (threshold) {
    for (let i = 3; i < input.length; i += 4) input[i] = input[i] < 128 ? 0 : 255
  }
  return { left, top, input, raw: { width, height, channels: 4 } }
}
async function pack(name, { width, height, cells, boxes }, quality) {
  const layers = await Promise.all(cells.map((entry, i) => cell(entry, boxes[i])))
  const data = await sharp({ create: { width, height, channels: 4, background: '#00000000' } })
    .composite(layers)
    .webp({ quality, effort: 5, smartSubsample: true })
    .toBuffer()
  const dest = new URL(name + '.webp', art)
  const tmp = new URL(name + '.pending', art)
  await writeFile(tmp, data)
  await rename(tmp, dest)
  console.log(name, data.length)
}
await pack('arrival', arrivalSheet(residentCells), 81)
for (let k = 0; k < 16; k++) await pack('fighter' + k, actionSheet(k), 91)
