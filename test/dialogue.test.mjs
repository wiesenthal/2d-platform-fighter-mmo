import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { Minds, detail } from '../minds.mjs'
import { offer } from '../stories.mjs'

function fixture(answer = async () => '') {
  const b = new Battle(298174)
  const p = { ...newProfile('Ash'), uid: 'ash' }
  b.add(1, p, () => {})
  const n = b.fighters.get(-11)
  const minds = Object.assign(Object.create(Minds.prototype), { ask: answer })
  return { b, n, p, send: (text, f = n, player = p) => minds.reply(f, player, text) }
}
test('the visitor gets a greeting, never the private activity prompt or a stranger’s dialogue', async () => {
  const { n, p, send } = fixture()
  n.life.thought = 'Walk my route.'
  const data = detail(n, p)
  assert.match(data.greeting, /Anko/)
  assert(!JSON.stringify(data).includes('Walk my route.'))
  await send('Call me Scout.')
  assert.match((await send('What did I tell you to call me?')).answer, /Scout/)
  const stranger = { ...newProfile('Rain'), uid: 'rain' }
  assert.deepEqual(detail(n, stranger).history, [])
  assert.doesNotMatch((await send('What is my name?', n, stranger)).answer, /Scout/)
  assert.equal(detail(n, p).history.length, 2)
})
test('the offline conversation follows pronouns, smith roles, favors and directions', async () => {
  const { n, p, send, b } = fixture()
  assert.match((await send('What happened to the bell?')).answer, /courier/)
  assert.match((await send('Why did she do it?')).answer, /storm/)
  assert.match((await send('Who hid the clapper?')).answer, /Goro/)
  assert.match((await send('Why?')).answer, /apprentice/)
  assert.match((await send('Where can I find him?')).answer, /Sunset Shrine/)
  assert.match((await send('Who made the clapper?', b.fighters.get(-3))).answer, /Anko/)
  assert.match((await send('What do you need?')).answer, /wood/)
  assert.match((await send('Where can I find that?')).answer, /maple/)
  p.bag.wood = 1
  assert(offer(n, p))
  assert.match((await send('What do you need?')).answer, /already helped/)
  assert.equal(detail(n, p).history.length, 6)
})
test('AI receives this visitor’s history and rejects contradictions or repetitive answers', async () => {
  let request,
    model = 'Bells are tricky to repair.'
  const { n, p, send } = fixture(async (f, prompt, role) => {
    request = { prompt, role }
    return model
  })
  n.life.thought = 'A secret plan'
  n.life.memory.push('Another visitor')
  assert.equal((await send('I like brass.')).generated, true)
  assert.equal((await send('What metal do you prefer?')).generated, false)
  assert.match(request.prompt, /I like brass/)
  assert.doesNotMatch(request.role + request.prompt, /secret plan|Another visitor/)
  model = 'The courier accidentally shattered it, and everyone forgot.'
  assert.equal((await send('What happened to the bell?')).generated, false)
  model = 'Goro buried it. Talk to him about it.'
  assert.equal((await send('Who hid the clapper?')).generated, true)
  n.life.grudge = p.uid
  assert.match(detail(n, p).greeting, /hitting me/)
})
