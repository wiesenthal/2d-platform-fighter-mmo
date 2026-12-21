import { peoples, sample } from './public/world.js'
import { voice } from './dialogue.mjs'
import { earn } from './progress.mjs'

const stories = [
  [
    'herb',
    'The second bed',
    'I wrote my sister’s name on the underside of a lily bulb. When the flower came up, I could read it in every petal. Then a child came to buy one, called me by my old nickname, and ran. She had our mother’s eyes.',
  ],
  [
    'ore',
    'What flour costs',
    'For a winter I dreamed of watching myself walk to the mill. When I bought that memory back, I saw who the dream belonged to. The miller stood at the window, counting his children as the bell rang. He counted one fewer every time.',
  ],
  [
    'wood',
    'The clapper',
    'I made the clapper hollow so a slip of paper would fit inside. The courier rolled up every name she could find. She made me swear to break the bell if I ever forgot her face. Do you know how long I held that hammer?',
  ],
  [
    'herb',
    'A blade in the river',
    'I was sent to stop the courier at the ford. She offered me the register. My whole company was on the first page, including men who still drew pay. I dropped my sword in the current and carried her the last mile.',
  ],
  [
    'ash',
    'The council vote',
    'They said we could offer up one memory, by consent, each year. My signature is still on the order. I found the change in the margin too late. A clerk crossed out “one memory” and wrote “the memory of one person”.',
  ],
  [
    'shard',
    'The prisoner',
    'In the storm I heard a voice saying my prayers one breath before I did. All these years I thought it was an echo. Then it answered a question I had been too afraid to ask. The mountain remembers us, and it is asking to be forgiven.',
  ],
]
const privateStories = {
  Nami: [
    'herb',
    'A song for my sister',
    'Pip remembers our sister as an adult. I remember a child who could not reach the latch. We kept arguing until we noticed the birthdays in the ledger. The mountain had been taking a different year of her life each winter.',
  ],
  Rook: [
    'ore',
    'The flight home',
    'The courier taught me to read by the lanterns. Once for danger, twice for home. I counted three flashes in the peaks the night she disappeared. Last night, for the first time, a lantern here answered.',
  ],
  Goro: [
    'wood',
    'A promise in brass',
    'My apprentice used to carve her initials under the tools. On the morning I woke alone, half my hammers carried a mark I could not read. I keep the fire lit because her last pair of tongs is still warming.',
  ],
  Mori: [
    'herb',
    'An order without a name',
    'Someone sends a silver coin each week to keep a room upstairs empty. The coins bear next year’s date. I was about to spend one when I saw a face in the metal. It was yours, asleep.',
  ],
}
const tells = [
  'hates the smell of wet cedar',
  'is learning to read old road signs',
  'keeps a paper bird for luck',
  'believes wolves are messengers',
  'collects lost buttons',
  'remembers every customer by their shoes',
  'is suspicious of gifts',
  'loves thunderstorms',
  'trades riddles for stories',
]
export function personality(f, map) {
  const region = map.get(f.region)
  const neighbors = region.residents.filter((n) => n.id !== f.id && !n.beast).map((n) => n.name)
  const local = tells[Math.floor(sample(map.seed, f.id, 111) * tells.length)]
  return (
    voice(f) +
    ' Lives in ' +
    region.name +
    ', ' +
    local +
    '. ' +
    (neighbors.length ? 'Friends: ' + neighbors.join(', ') + '. ' : '') +
    (f.beast ? '' : 'Your private history: ' + (privateStories[f.name] || stories[f.role])[2])
  )
}
export function favor(f, p) {
  if (f.beast) return null
  const [item, title, text] = privateStories[f.name] || stories[f.role]
  const trusted = p.stories?.[f.id]
  return { item, title, needs: 1, known: !!trusted, text: trusted ? text : undefined }
}
export function offer(f, p) {
  const q = favor(f, p)
  if (!q || q.known || !p.bag[q.item]) return false
  p.bag[q.item]--
  const life = f.life
  life.goods++
  life.ties[p.uid] = (life.ties[p.uid] || 0) + 4
  if (life.grudge === p.uid) life.grudge = ''
  const chapter = privateStories[f.name] || stories[f.role]
  p.stories ??= {}
  p.stories[f.id] = { title: chapter[1], text: chapter[2], name: f.name, role: peoples[f.role][0] }
  life.memory.push(p.name + ' shared supplies. I told them about ' + chapter[1] + '.')
  life.memory = life.memory.slice(-8)
  earn(p, 32, 12)
  return true
}
export function settleAway(life, now) {
  if (!life.saved) return
  const shifts = Math.min(48, Math.floor((now - life.saved) / 60000))
  if (!shifts) return
  if (life.goal === 'gather') life.goods += Math.min(shifts, 3)
  if (life.goal === 'trade') {
    const sold = Math.min(shifts, life.goods)
    life.goods -= sold
    life.gold = (life.gold || 0) + sold * 4
  }
  if (life.goal === 'rest') life.injury = 0
  life.goods = Math.max(0, life.goods - Math.floor(shifts / 5))
  life.memory.push(
    'I spent my last shift on ' + life.goal + ' duty. I have ' + life.goods + ' supplies left.',
  )
  life.memory = life.memory.slice(-8)
  life.saved = now
}
