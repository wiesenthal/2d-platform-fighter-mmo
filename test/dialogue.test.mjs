import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Battle, newProfile } from '../battle.mjs'
import { Minds, detail } from '../minds.mjs'
import { offer } from '../stories.mjs'
import { conversation } from '../dialogue.mjs'
import { detectChatModel, localChat } from '../npc-chat.mjs'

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

test('an opinion and a memory after the clapper get different answers, including offline', async () => {
  const { b, send, p, n } = fixture()
  const goro = b.fighters.get(-3)
  const burial = await send('Who hid the clapper?', goro)
  const opinion = await send('Was it worth it?', goro)
  const memory = await send('What was she like?', goro)
  assert.equal(new Set([burial.answer, opinion.answer, memory.answer]).size, 3)
  assert.match(opinion.answer, /apprentice/)
  assert.match(memory.answer, /anvil/)
  assert.doesNotMatch(memory.answer, /clapper/)
  assert.match((await send('Why did you become a smith?')).answer, /nail/)
  assert.match((await send('Do you still enjoy it?')).answer, /pan/)
  assert.notEqual((await send('How are you?', n, p)).answer, (await send('How are you?', goro, p)).answer)
})

test('story questions keep character voice and only this player’s turns in native chat roles', async () => {
  const { send, n, p } = fixture()
  n.life.memory.push('Secret from a different traveler')
  await send('Call me Scout.')
  await send('How are you?')
  const { messages, role } = conversation(n, p, 'Who hid the clapper?', detail(n, p))
  assert.deepEqual(
    messages.map((m) => m.role),
    ['system', 'user', 'assistant', 'user', 'assistant', 'user'],
  )
  assert.match(role, /bent nails/)
  assert.match(role, /Goro/)
  assert.doesNotMatch(JSON.stringify(messages), /Secret from|Your private history/)
  assert.equal(messages[1].content, 'Call me Scout.')
  assert.equal(messages.at(-1).content, 'Who hid the clapper?')
})

test('a reply cannot echo a block of the character instructions', async () => {
  const { send } = fixture(async (f, prompt, role) => role.split('\n')[1])
  assert.equal((await send('How are you?')).generated, false)
})

test('a nickname survives a change of subject and town directions match the resident’s home', async () => {
  const { send, b, n, p } = fixture()
  await send('Hi Anko, my name is Sunny.')
  assert.match((await send('What should I check out?')).answer, /Mori/)
  const { role } = conversation(n, p, 'Whats my name again?', detail(n, p))
  assert.match(role, /Sunny/)
  assert.doesNotMatch(role, /"Ash"/)
  assert.match((await send('Whats my name again?')).answer, /Sunny/)
  const goro = b.fighters.get(-3)
  assert.match((await send('What should I check out?', goro)).answer, /Cloudwalk/)
  assert.match((await send('How do I help you?', goro)).answer, /wood/)
})

test('a lost name or a shared past cannot be invented for the apprentice', async () => {
  let line = 'Goro buried it to save his apprentice, Kaelen, from the council.'
  const { b, send } = fixture(async () => line)
  const burial = await send('Who hid the clapper?')
  assert.equal(burial.generated, false)
  assert.doesNotMatch(burial.answer, /Kaelen/)
  const goro = b.fighters.get(-3)
  line = 'I buried it to save my apprentice.'
  assert.equal((await send('Who hid the clapper?', goro)).generated, true)
  line = 'She tapped twice before striking, just as you taught me years ago.'
  const memory = await send('What was she like?', goro)
  assert.equal(memory.generated, false)
  assert.doesNotMatch(memory.answer, /you taught/)
  line = 'Her name was Kaelen but I forgot her last name.'
  const lost = await send('What was her name?', goro)
  assert.match(lost.answer, /can’t remember/)
  assert.doesNotMatch(lost.answer, /Kaelen/)
})

test('Goro can miss his apprentice and still stand by the decision to protect her', async () => {
  let line = 'I hid it to protect my apprentice.'
  const { b, send } = fixture(async () => line)
  const goro = b.fighters.get(-3)
  await send('Who hid the clapper?', goro)
  line = 'No. I regret burying that tool for her. I would never do that again.'
  const response = await send('Was it worth it?', goro)
  assert.equal(response.generated, false)
  assert.match(response.answer, /again/)
  line = 'I stand by what I did. I miss her every day.'
  assert.equal((await send('Do you regret it?', goro)).generated, true)
})

test('local chat passes the conversation as messages and returns only spoken content', async (t) => {
  const messages = [{ role: 'user', content: 'Who are you?' }]
  const model = 'qwen3.5:9b'
  const seen = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    seen.push([url, JSON.parse(init.body)])
    return Response.json({ message: { content: 'I’m Anko.', thinking: 'hidden' } })
  })
  assert.equal(await localChat(model, messages), 'I’m Anko.')
  const [[url, body]] = seen
  assert.equal(url, 'http://127.0.0.1:11434/api/chat')
  assert.equal(body.model, model)
  assert.equal(body.think, false)
  assert.deepEqual(body.messages, messages)
})

test('auto-selection skips unavailable or remote models', async (t) => {
  if (process.env.NPC_AI === 'off' || process.env.OLLAMA_MODEL) return
  const entry = { name: 'qwen3.5:9b' }
  let models = [{ ...entry, remote_host: 'https://remote.example' }]
  t.mock.method(globalThis, 'fetch', async () => Response.json({ models }))
  assert.equal(await detectChatModel(), '')
  models = [entry]
  assert.equal(await detectChatModel(), entry.name)
  models = []
  assert.equal(await detectChatModel(), '')
})

test('an immediate first question uses a local chat model even while discovery is in progress', async (t) => {
  if (process.env.NPC_AI === 'off' || process.env.OLLAMA_MODEL) return
  const { n, p } = fixture()
  const minds = Object.assign(Object.create(Minds.prototype), { label: 'Daily routines' })
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/tags')) return Response.json({ models: [{ name: 'qwen3.5:9b' }] })
    return Response.json({ message: { content: 'Pass me that nail, would you?' } })
  })
  minds.refreshDialogue()
  const result = await minds.reply(n, p, 'What are you working on?')
  assert.equal(result.model, 'Ollama · qwen3.5:9b')
  assert.equal(result.answer, 'Pass me that nail, would you?')
})
