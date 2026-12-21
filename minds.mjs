import { activity, assign, choices, shift, partner } from './routines.mjs'
import { favor } from './stories.mjs'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { peoples } from './public/world.js'
import { conversation, greeting, resolveReply } from './dialogue.mjs'
import { detectChatModel, localChat } from './npc-chat.mjs'
import { cloudLabel } from './cloud-chat.mjs'

export const remember = (life, text) => {
  life.memory.push(text.slice(0, 320))
  life.memory = life.memory.slice(-8)
}
const action = {
  gather: 'gather supplies',
  trade: 'tend the stall',
  visit: 'visit a neighbor',
  guard: 'watch the road',
  hunt: 'track wolves',
  patrol: 'walk my route',
  rest: 'take a rest',
  work: 'work at my post',
}
const clock = () => Math.floor(Date.now() / 30000) % 24
const roleFor = (f) => (f.beast ? (f.boss ? 'ancient toll collector' : 'wild spirit') : peoples[f.role][0])
export function detail(f, p) {
  const life = f.life
  return {
    name: f.name,
    role: roleFor(f),
    favor: favor(f, p),
    id: f.id,
    level: f.level,
    skin: f.skin,
    kind: f.kind,
    greeting: greeting(f, p),
    goal: life.goal,
    activity: activity(f),
    goods: life.goods,
    trust: life.ties[p.uid] || 0,
    known: !!p.uid && life.grudge === p.uid,
    history: (life.chats?.[p.uid] || []).slice(-6),
  }
}
export class Minds {
  constructor() {
    this.label = 'Daily routines'
    this.busy = null
    this.queue = []
    this.serial = 0
    if (process.env.NPC_AI === 'off' || process.env.GROQ_API_KEY) return
    this.chatModel = process.env.OLLAMA_MODEL || ''
    this.refreshDialogue()
    if (process.env.OLLAMA_MODEL) {
      this.label = 'Ollama · ' + process.env.OLLAMA_MODEL
      this.ollama = true
      return
    }
    if (process.platform !== 'darwin') return
    this.label = 'Starting on-device AI'
    // Swift must select the host SDK and its matching Foundation Models macros.
    const env = { ...process.env }
    delete env.SDKROOT
    const child = spawn('/usr/bin/swift', [fileURLToPath(new URL('./Residents.swift', import.meta.url))], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env,
    })
    this.child = child
    child.stderr.on('data', (data) => console.warn('NPC model:', String(data).trim().slice(0, 220)))
    child.stdin.on('error', () => {})
    child.on('error', () => this.offline())
    child.on('exit', () => this.offline())
    createInterface({ input: child.stdout }).on('line', (line) => {
      let response
      try {
        response = JSON.parse(line)
      } catch {
        return
      }
      if (response.id === 0) {
        if (!response.ok) return this.offline()
        this.label = response.text
        this.ready = true
        this.pump()
      } else this.finish(response.id, response.ok ? response.text : '')
    })
  }
  get dialogueLabel() {
    if (this.cloud) return cloudLabel
    return this.chatModel ? 'Ollama · ' + this.chatModel : this.label
  }
  refreshDialogue() {
    if (this.checkingChat || this.cloud || process.env.NPC_AI === 'off') return this.checkingChat
    this.checkingChat = detectChatModel().then((model) => {
      this.chatModel = model
      this.checkingChat = null
      this.nextCheck = Date.now() + 60000
    })
    return this.checkingChat
  }
  offline() {
    this.label = 'Daily routines'
    this.ready = false
    this.child = null
    if (this.busy) this.finish(this.busy.id, '')
    for (const task of this.queue.splice(0)) {
      clearTimeout(task.deadline)
      task.done('')
    }
  }
  finish(id, text) {
    if (this.busy?.id !== id) return
    const task = this.busy
    this.busy = null
    clearTimeout(task.timer)
    task.done(
      text
        .replace(/[\n\r]+/g, ' ')
        .replace(/^["“]|["”]$/g, '')
        .trim(),
    )
    this.pump()
  }
  pump() {
    if (this.busy || !this.queue.length || (!this.ready && !this.ollama)) return
    const task = (this.busy = this.queue.shift())
    clearTimeout(task.deadline)
    const { id, role, prompt, words, plan } = task
    task.timer = setTimeout(() => this.finish(id, ''), plan ? 22000 : 12500)
    if (this.ollama) {
      fetch('http://127.0.0.1:11434/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL,
          system: role,
          prompt,
          stream: false,
          options: { num_predict: words },
        }),
        signal: AbortSignal.timeout(20000),
      })
        .then((r) => r.json())
        .then((r) => this.finish(id, r.response || ''))
        .catch(() => this.finish(id, ''))
    } else this.child.stdin.write(JSON.stringify({ id, role, prompt, words, plan }) + '\n')
  }
  ask(f, prompt, dialog = '') {
    const life = f.life
    const role =
      dialog ||
      'Roleplay as ' +
        f.name +
        ', a level ' +
        f.level +
        ' ' +
        roleFor(f) +
        ' in a fantasy mountain village. ' +
        f.persona +
        ' The village sacrificed memories to the mountain for shelter from storms. A courier broke the shrine bell to save the forgotten. The smith hid its clapper. Never leave character. Keep to this world. Do not invent trades or grant items. You have ' +
        life.goods +
        ' supplies. Local hour ' +
        clock() +
        '. Your recent memories: ' +
        life.memory.join(' / ') +
        '.'
    if ((!this.child && !this.ollama) || this.queue.length > 24) return Promise.resolve('')
    return new Promise((done) => {
      const job = { id: ++this.serial, role, prompt, words: dialog ? 150 : 90, plan: !dialog, done }
      this.queue.push(job)
      if (dialog) this.queue.sort((a, b) => Number(a.plan) - Number(b.plan))
      job.deadline = setTimeout(
        () => {
          const i = this.queue.indexOf(job)
          if (i >= 0) {
            this.queue.splice(i, 1)
            done('')
          }
        },
        dialog ? 8500 : 19000,
      )
      job.deadline.unref()
      this.pump()
    })
  }
  async plan(f, battle) {
    const life = f.life
    const place = battle.map.get(f.region)
    const friend = partner(f, place)
    const allowed = choices(f)
    const needs = []
    if (!life.goods) needs.push('no supplies left, gather at a resource')
    if (life.goods >= 2) needs.push('trade your surplus')
    if (f.damage > 25 || clock() < 5) needs.push('rest to regain strength')
    if (friend && allowed.includes('visit')) needs.push('visit ' + friend.name + ', a friend you miss')
    if (allowed.includes('guard')) needs.push('guard the road against danger')
    if (f.role === 1) needs.push('trade with passing travelers')
    if (f.role === 2) needs.push('return to work at the forge')
    if (!needs.length) needs.push(action[allowed[0]])
    const priority = needs[(Math.floor(Date.now() / 60000) + Math.abs(f.id)) % needs.length]
    const prompt =
      'Life in ' +
      place.name +
      '. You just finished a shift to ' +
      action[life.goal] +
      '. Your pressing concern is ' +
      priority +
      '. Other needs: ' +
      needs.join(', ') +
      '. What do you choose to do next? Give a concrete personal reason. ' +
      (this.ollama ? 'Format: ' + allowed.join(' or ') + ', a vertical bar, your reason.' : '')
    let goal
    if (this.cloud) {
      const news = this.archive.chapters
        .filter((c) => c.level)
        .map((c) => c.line)
        .join(' ')
      const decision = await this.cloud.generate(
        'routine',
        [
          {
            role: 'system',
            content:
              'You are ' +
              f.name +
              ' in ' +
              place.name +
              '. ' +
              f.persona.split('Your private history:')[0] +
              ' Village news: ' +
              news,
          },
          {
            role: 'user',
            content: prompt + ' Return a JSON object with "goal" chosen from ' + allowed.join(', ') + '.',
          },
        ],
        true,
      )
      goal = decision?.goal
    } else {
      const response = await this.ask(f, prompt)
      goal = allowed.find((g) =>
        response
          .split('|')[0]
          .toLowerCase()
          .split(/[^a-z]+/)
          .includes(g),
      )
    }
    if (allowed.includes(goal) && !(f.talking > Date.now()) && !(life.intentUntil > Date.now())) {
      life.lastAI = Date.now()
      life.intent = goal
      life.intentUntil = Date.now() + 44000
      assign(f, place, goal)
    }
  }
  tick(battle) {
    if (
      !this.cloud &&
      process.env.NPC_AI !== 'off' &&
      battle.humans.size &&
      !this.chatModel &&
      (!this.nextCheck || Date.now() > this.nextCheck)
    )
      this.refreshDialogue()
    if (!battle.humans.size) return
    const now = Date.now(),
      players = battle.players
    let candidate,
      score = -Infinity
    for (const f of battle.fighters.values()) {
      if (!f.bot || f.dead || f.talking > now) continue
      const life = f.life,
        area = battle.map.get(f.region)
      const goal = shift(f, area, battle.effects, now)
      if (goal !== life.goal || !life.lastPlan) assign(f, area, goal, now)
      if (f.beast || life.intentUntil > now || now - (life.lastAsked || 0) < 90000) continue
      const d = Math.min(...players.map((p) => Math.hypot(p.x - f.x, p.y - f.y)))
      const weight = now - (life.lastAsked || 0) - d * 30
      if (d < 1150 && weight > score) {
        candidate = f
        score = weight
      }
    }
    if (
      !candidate ||
      this.planning ||
      this.busy ||
      now < this.nextPlan ||
      (!this.cloud && !this.ready && !this.ollama)
    )
      return
    candidate.life.lastAsked = now
    this.nextPlan = now + (this.cloud ? 301000 : 18000)
    this.planning = this.plan(candidate, battle)
      .catch(() => {})
      .finally(() => (this.planning = null))
  }
  async reply(f, p, text) {
    // A conversation can start during the first local model lookup.
    if (this.checkingChat && !this.chatModel) await this.checkingChat
    const life = f.life
    const prior = detail(f, p)
    const memory = this.archive?.recall(f, p, text)
    prior.turns = memory?.turns
    prior.account = memory?.account
    prior.news = memory?.news
    // Only this simulation-authored encounter may cross visitor boundaries.
    // The general memory log also contains names and private interactions.
    prior.social = life.social
    const request = conversation(f, memory?.name ? { ...p, name: memory.name } : p, text, prior)
    const { role, prompt, hint } = request
    let model = this.dialogueLabel
    let line = ''
    // Dialogue needn't wait for the next villager to finish deciding where to walk.
    let reflection
    if (this.cloud) {
      reflection = await this.cloud.speak(p.uid, request, memory?.context, choices(f))
      if (typeof reflection?.answer === 'string') line = reflection.answer
    } else if (this.chatModel) {
      line = await localChat(this.chatModel, request.messages)
      if (!line) this.refreshDialogue()
    }
    if (!line && !this.ollama && !this.cloud) {
      model = this.label
      line = await this.ask(f, prompt, role)
    }
    const result = resolveReply(line, prior, hint, role)
    if (result.generated && choices(f).includes(reflection?.goal)) {
      life.intent = reflection.goal
      life.intentUntil = Date.now() + 55000
    }
    // A model can repeat the written greeting exactly while extracting a useful
    // introduction. Keep that visitor's note even if the spoken line was replaced.
    const note = !text.includes('?') && /\b(?:I|my|me)\b/i.test(text) ? reflection?.memory : undefined
    this.archive?.record(f, p, text, hint.topic, result.generated ? reflection : { memory: note })
    life.chats ??= {}
    const thread = life.chats[p.uid] ?? []
    life.chats[p.uid] = [...thread, { q: text, a: result.answer, topic: hint.topic }].slice(-6)
    life.ties[p.uid] = limitTrust((life.ties[p.uid] || 0) + (life.grudge === p.uid ? -1 : 1))
    remember(life, 'I spoke with ' + p.name + ' in ' + f.place + '.')
    return { ...result, model: result.generated ? model : 'Story dialogue' }
  }
}
function limitTrust(value) {
  return Math.max(-100, Math.min(100, value))
}
