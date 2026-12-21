import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Chronicle } from '../chronicle.mjs'
import { CloudChat } from '../cloud-chat.mjs'
import { Battle, newProfile } from '../battle.mjs'
import { Minds, detail } from '../minds.mjs'
import { gather } from '../economy.mjs'
import { conversation, resolveReply } from '../dialogue.mjs'
import { Landscape } from '../public/world.js'
import { choices, partner, destination, shift } from '../routines.mjs'

test('personal notes and nicknames outlast the recent turns, but only topics reach other visitors', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'village-'))
  const file = join(dir, 'world.sqlite')
  let db = new DatabaseSync(file)
  t.after(() => {
    db.close()
    rmSync(dir, { force: true, recursive: true })
  })
  const b = new Battle(298174),
    p = { ...newProfile('Oak'), uid: 'guest1' },
    other = { ...newProfile('Pip'), uid: 'guest2' }
  b.add(1, p, () => {})
  const f = b.fighters.get(-3),
    archive = new Chronicle(db)
  let context
  const cloud = {
    speak: async (uid, request, recall) => {
      context = recall
      if (uid === p.uid && request.hint.topic === 'name')
        return { answer: 'Well met, Finch!', memory: 'Finch plays the mandolin.', subject: 'other' }
      if (uid === p.uid) return { answer: 'I buried it to protect my apprentice.', subject: 'bell' }
      return { answer: 'Travelers have been asking about the bell.', subject: 'gossip' }
    },
  }
  const minds = Object.assign(Object.create(Minds.prototype), { archive, cloud })
  await minds.reply(f, p, 'Call me Finch. I play the mandolin.')
  for (let n = 0; n < 9; n++) await minds.reply(f, p, 'Who hid the clapper?')
  assert.equal(detail(f, p).history.length, 6)
  assert(!JSON.stringify(detail(f, p)).includes('mandolin'))
  assert.equal(archive.chapters[0].voices, 1)
  assert.equal(archive.events.length, 1)
  assert(!JSON.stringify(archive.events).match(/mandolin|Finch|guest1/))
  db.close()
  db = new DatabaseSync(file)
  minds.archive = new Chronicle(db)
  const record = minds.archive.recall(f, p, 'Which instrument?')
  assert.equal(record.name, 'Finch')
  assert.equal(record.turns, 10)
  assert.match(record.context, /mandolin/)
  assert.equal(minds.archive.events.length, 1)
  assert.equal(minds.archive.recall(b.fighters.get(-11), p).turns, 0)
  await minds.reply(f, other, 'What have other travelers asked you about?')
  assert.match(context, /cracked bell/)
  assert.doesNotMatch(context, /mandolin|Finch|guest1/)
  assert.equal(detail(f, other).history.length, 1)
  assert(!JSON.stringify(minds.archive.chapters).match(/Finch|guest1|mandolin/))
})
test('a written greeting still keeps the private note from the introduction', async (t) => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const b = new Battle(298174),
    p = { ...newProfile('Reed'), uid: 'v1' }
  b.add(1, p, () => {})
  const smith = b.fighters.get(-3)
  const archive = new Chronicle(db)
  const cloud = {
    speak: async () => ({
      answer: 'Good to meet you, Finch.',
      memory: 'Finch carves wooden birds.',
      subject: 'bell',
    }),
  }
  const minds = Object.assign(Object.create(Minds.prototype), { archive, cloud })
  const reply = await minds.reply(smith, p, 'Call me Finch. I carve wooden birds.')
  assert.equal(reply.generated, false)
  assert.match(archive.recall(smith, p).context, /wooden birds/)
  assert.doesNotMatch(archive.recall(smith, { uid: 'other' }).context, /Finch|birds/)
  assert.equal(archive.effects.bell, 0)
})
test('news distinguishes a topic of conversation from a new event', () => {
  const f = new Landscape(298174).get(0).residents[2]
  const p = newProfile('Pine')
  const prior = {
    history: [],
    role: 'smith',
    account: 'Three travelers have asked me about the cracked bell.',
    news: ['Two forges share the same missing name.'],
  }
  const { hint } = conversation(f, p, 'Any news?', prior)
  assert.equal(
    resolveReply('The bell cracked again and the forges share one name.', prior, hint).generated,
    false,
  )
  assert.equal(resolveReply('Anko and I found the same name at both forges.', prior, hint).generated, true)
})
test('separate conversations light three stages and affect resource yields once', () => {
  const db = new DatabaseSync(':memory:'),
    a = new Chronicle(db)
  const b = new Battle(298174),
    p = { ...newProfile('Wood'), uid: 'a' }
  const hero = b.add(1, p, () => {}),
    npc = b.fighters.get(-3)
  const milestones = []
  a.changed = (line) => {
    b.effects = a.effects
    if (line) milestones.push(line)
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) a.record(npc, { uid: String(i) }, 'tell me about the clapper', 'hidden')
    assert.equal(a.chapters[0].voices, i + 1)
  }
  assert.deepEqual(a.effects, { bell: 3, lilies: 0, road: 0 })
  assert.equal(milestones.length, 3)
  const ore = b.map.at(0).nodes.find((n) => n.type === 'ore')
  Object.assign(hero, { x: ore.x, y: ore.y })
  assert.equal(gather(b, hero, ore.id), '+3 Ore   +6 XP')
  assert.equal(p.bag.ore, 3)
  a.report('boss/1', 'The pass is clear.')
  a.report('boss/1', 'The pass is clear.')
  assert.equal(a.events.filter((l) => l.includes('pass')).length, 1)
  db.close()
})

test('Groq stays server-side, uses structured output, and respects a persisted daily limit', async (t) => {
  const db = new DatabaseSync(':memory:')
  const chat = new CloudChat(db, 'test-only')
  let calls = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions')
    const body = JSON.parse(options.body)
    assert.equal(body.model, 'openai/gpt-oss-20b')
    assert.equal(body.include_reasoning, false)
    assert.equal(body.response_format.type, 'json_object')
    assert(!options.body.includes('test-only'))
    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ answer: 'Hello.' }) } }],
    })
  })
  const message = {
    messages: [
      { role: 'system', content: 'hello' },
      { role: 'user', content: 'Hi' },
    ],
    role: 'Test',
  }
  const first = await chat.speak('person', message, '', [])
  assert.equal(first.answer, 'Hello.')
  assert.equal(await chat.speak('person', message, '', []), undefined)
  db.exec('UPDATE ai_usage SET count=300')
  assert.equal(await new CloudChat(db, 'test-only').speak('person2', message, '', []), undefined)
  assert.equal(calls, 1)
  db.close()
})
test('market jobs follow resources, strongholds have a boss, dens and watch posts are separate', () => {
  const districts = new Set()
  for (const seed of [19, 298174, 8981]) {
    const map = new Landscape(seed)
    for (let i = -110; i <= 110; i++) {
      const area = map.get(i),
        { residents } = area
      districts.add(area.district)
      assert.equal(new Set(residents.map((f) => f.id)).size, residents.length)
      assert.equal(new Set(residents.map((f) => f.level)).size, residents.length)
      if (area.town) {
        assert(residents.every((f) => !f.beast))
        for (const [type, role] of [
          ['shop', 1],
          ['forge', 2],
          ['herb', 0],
        ]) {
          const node = area.nodes.find((n) => n.type === type)
          assert(
            residents.some((f) => f.role === role && Math.abs(f.home - node.x) < 95 && f.homeY === node.y),
          )
        }
      }
      if (area.boss) assert(residents.length === 1 && residents[0].boss)
      if (area.district === 'wild') assert(residents.every((f) => f.beast))
      if (area.district === 'watch') assert(residents.every((f) => !f.beast))
      for (const f of residents) {
        assert(area.platforms.some(([a, b, y]) => f.home >= a && f.home <= b && f.homeY === y))
        if (!f.beast) assert(!partner(f, area)?.beast)
        f.life = {}
        for (let hour = 0; hour < 24; hour += 4) {
          f.life.goal = shift(f, area, {}, hour * 30000)
          assert(choices(f).includes(f.life.goal), area.name + ' ' + f.name + ' ' + f.life.goal)
          assert(Number.isFinite(destination(f, area, 3)))
        }
      }
    }
  }
  assert.equal(districts.size, 7)
})

test('a conversation can change the next shift but cannot assign a smith to a hunt', () => {
  const a = new Landscape(298174).get(-1),
    smith = a.residents.find((f) => f.name === 'Anko')
  const now = 12 * 30000
  smith.life = { intent: 'visit', intentUntil: now + 60000 }
  assert.equal(shift(smith, a, {}, now), 'visit')
  assert.equal(partner(smith, a).name, 'Mori')
  smith.life.intent = 'hunt'
  assert.equal(shift(smith, a, {}, now), 'work')
  smith.life.intent = 'visit'
  assert.equal(shift(smith, a, {}, now + 61000), 'work')
})

test('friends on the same visiting shift meet face to face instead of walking past each other', () => {
  const area = new Landscape(298174).get(-1)
  const [merchant, smith] = area.residents.slice(1, 3)
  const neighbors = new Map([
    [merchant.id, merchant],
    [smith.id, smith],
  ])
  for (const f of neighbors.values()) f.life = { goal: 'visit', friend: partner(f, area).name }
  const left = destination(merchant, area, 0, neighbors)
  const right = destination(smith, area, 0, neighbors)
  assert(merchant.home < left && left < right && right < smith.home)
  assert.equal(right - left, 108)
  smith.life.goal = 'work'
  smith.x = smith.home + 74
  assert.equal(destination(merchant, area, 0, neighbors), smith.x - 104)
})
