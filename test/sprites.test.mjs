import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { actionSheet, arrivalSheet, sceneryCells } from '../public/sheets.js'
import { roster } from '../public/world.js'
import { artIndex } from '../public/motion.js'

function checkSheet(name, sheet) {
  const data = readFileSync(new URL('../public/art/' + name + '.webp', import.meta.url))
  assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X', name)
  assert.equal(data.readUInt32LE(4) + 8, data.length, name)
  assert.equal(data.readUIntLE(24, 3) + 1, sheet.width, name)
  assert.equal(data.readUIntLE(27, 3) + 1, sheet.height, name)
  assert.equal(sheet.boxes.length, sheet.cells.length)
  for (const [x, y, w, h] of sheet.boxes)
    assert(w > 0 && h > 0 && x >= 0 && y >= 0 && x + w <= sheet.width && y + h <= sheet.height, name)
  return data.length
}

test('the opening sheet fits every selectable fighter, residents and walkable terrain in one transfer', () => {
  const sheet = arrivalSheet(roster.length)
  assert(checkSheet('arrival', sheet) < 512 * 1024)
  for (const k of roster.keys()) assert.deepEqual(sheet.cells[k], actionSheet(k).cells[0])
  assert.deepEqual(sheet.cells.slice(roster.length), sceneryCells)
  for (const name of ['terrain', 'island', 'town', 'props', 'beasts', 'folk'])
    assert(sceneryCells.some((cell) => cell.source === name))
})

test('every action sheet includes the original poses for one fighter', () => {
  for (const k of roster.keys()) {
    const sheet = actionSheet(k)
    checkSheet('fighter' + k, sheet)
    const tracks = new Set(sheet.cells.map((cell) => cell.pose))
    assert.equal(tracks.size, k < 4 ? 15 : 12)
    assert.equal(sheet.cells[0].pose, 'idle')
    for (const pose of [
      'run',
      'air',
      'strike',
      'kick',
      'wind',
      'low',
      'upper',
      'guard',
      'plunge',
      'reverse',
      'reel',
    ])
      assert(tracks.has(pose))
  }
})

test('wild spirits and villagers use their own matching fighter sprites', () => {
  const names = [
    'Pip',
    'Mori',
    'Anko',
    'Sable',
    'Raigo',
    'Iris',
    'Ashpaw',
    'Mistfang',
    'Embermane',
    'Iron Tusk',
    'Hollow King',
    'Storm Dragon',
  ]
  const skins = [0, 1, 2, 3, 4, 5, 10, 11, 12, 13, 14, 15]
  assert.deepEqual(
    skins.map((skin) => roster[artIndex({ skin })].name),
    names,
  )
  for (const kind of roster.keys()) assert.equal(artIndex({ skin: -1, kind }), kind)
})
