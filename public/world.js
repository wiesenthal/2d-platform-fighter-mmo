import { withStyle } from './styles.js'
import { challengers } from './challengers.js'

export const roster = [
  {
    name: 'Kitsu',
    role: 'Fox duelist',
    color: '#ff7449',
    speed: 430,
    mass: 1,
    jump: 960,
    reach: 139,
    power: 10,
    cooldown: 1.45,
    move: 'Foxfire',
    side: ['Crossfire', 'Cut through a rival. A hit shortens the cooldown.'],
    low: ['Cinder Trap', 'Plant an ember that explodes when approached.'],
    air: ['Tailspin', 'Cut on both sides in midair.'],
    heavy: ['Sun Cleave', 'Charge a long, launching sword strike.'],
    detail: 'Throw a blazing wisp straight ahead. Chase it down with a dash, then finish with your sword.',
  },
  {
    name: 'Goro',
    role: 'Oni bruiser',
    color: '#de8aff',
    speed: 350,
    mass: 1.19,
    jump: 910,
    reach: 121,
    power: 14,
    cooldown: 2.1,
    move: 'Iron Rush',
    side: ['Anchor Chain', 'Hook a rival and pull them into punching range.'],
    low: ['Fault Line', 'Send two shockwaves along the ground.'],
    air: ['Anvil Drop', 'Spike an airborne rival straight down.'],
    heavy: ['Bell Crusher', 'Lift rivals with a charged uppercut.'],
    detail: 'Charge through attacks with an armored shoulder strike. Your weight makes you harder to launch.',
  },
  {
    name: 'Nami',
    role: 'Mist weaver',
    color: '#66ffce',
    speed: 385,
    mass: 0.92,
    jump: 980,
    reach: 128,
    power: 9,
    cooldown: 2.5,
    move: 'Tide Orb',
    side: ['Undertow', 'Slip forward, dragging rivals through your wake.'],
    low: ['Whirlpool', 'Draw rivals in, then blast them upward.'],
    air: ['Mist Step', 'Spring upward when your palm connects.'],
    heavy: ['Deep Freeze', 'Launch and slow everyone in reach.'],
    detail: 'Weave a slow, piercing orb. Every rival it touches is slowed for a moment.',
  },
  {
    name: 'Rook',
    role: 'Storm crow',
    color: '#74d9ff',
    speed: 490,
    mass: 0.89,
    jump: 1010,
    reach: 112,
    power: 9,
    cooldown: 1.8,
    move: 'Feather Fan',
    side: ['Return Flight', 'Throw a crescent that cuts again on its way back.'],
    low: ['Skyfall', 'Vault backward as five blades rain down.'],
    air: ['Talon Kick', 'Bounce off a rival and refresh your recovery.'],
    heavy: ['Gale Break', 'Blast a rival sideways across the road.'],
    detail: 'Toss three blades at different angles. Use your speed to catch rivals in the air.',
  },
  ...challengers,
].map(withStyle)
export const trails = [
  { name: 'Classic', color: null, cost: 0, level: 1 },
  { name: 'Gold dust', color: '#ffce39', cost: 35, level: 1 },
  { name: 'Frost', color: '#6ff8ff', cost: 95, level: 2 },
  { name: 'Blossom', color: '#ff81be', cost: 145, level: 3 },
  { name: 'Spirit fire', color: '#b589ff', cost: 200, level: 4 },
  { name: 'Aurora', color: '#5dffad', cost: 350, level: 6 },
]
export const keys = {
  left: 1,
  right: 2,
  down: 4,
  jump: 8,
  attack: 16,
  special: 32,
  rise: 64,
  dash: 128,
  power: 256,
  up: 512,
  soft: 1024,
}
export const xpGoal = (level) => 100 + (level - 1) * 35
export const limit = (value, min, max) => Math.max(min, Math.min(max, value))
export const dashTime = 0.82
export const riseTime = 1.05
export const step = 1 / 60

export const quests = [
  [
    'The Silent Bell',
    'Talk to a villager',
    'talk',
    1,
    45,
    20,
    'The warning bell rang once last winter, then cracked down the middle. In the morning every house had an extra place set for breakfast. Nobody could remember who it was for. Find a villager and ask what they lost.',
    'Walk near a named character and press E. Reedmarket is west of the shrine.',
  ],
  [
    'A Place for Two',
    'Gather wood',
    'wood',
    3,
    50,
    24,
    'The carpenter kept the measurements of a second child’s bed. Another family found a pair of worn boots under the table. The village built a shelter for those who might still come home.',
    'Press E near a maple. Wood regrows over time.',
  ],
  [
    'The Empty Bed',
    'Build a camp',
    'camp',
    1,
    70,
    30,
    'A torn ledger survived the fire. Beside a list of names, someone had written “keep a lamp burning”. Your tent will mark a way back.',
    'Open your bag with G and pitch a camp on clear ground. It becomes your return point.',
  ],
  [
    'Brass in the Ash',
    'Defeat wild spirits',
    'beast',
    2,
    75,
    35,
    'The wolves came down from the pass with splinters of bell metal in their paws. They howl in the voices of people the village forgot.',
    'Fight a wolf on the open road. Hold J for a combo, then use K to drive it back.',
  ],
  [
    'What the Smith Hid',
    'Forge a bell shard',
    'shard',
    1,
    95,
    45,
    'A smith buried the clapper. The bell was never a warning. Each toll traded a living memory to the mountain in exchange for a year without storms.',
    'Gather ore from blue crystals, collect spirit ash from creatures, then craft a shard in your bag.',
  ],
  [
    'A Name in Ink',
    'Read a sealed cache',
    'chest',
    1,
    110,
    55,
    'Inside the clapper you find two names scratched in a child’s hand. One belongs to the lost bell keeper. The other is yours. A courier hid the rest of the register along the high road.',
    'Find a chest on a ledge and press E. Check the map with M.',
  ],
  [
    'The Old Bargain',
    'Trade at a shop',
    'trade',
    1,
    120,
    55,
    'The village council voted to pay the mountain in secret. One merchant bought back a single memory and has been trying to sell it ever since.',
    'Look for the turquoise awning in a town. Buy or sell something there.',
  ],
  [
    'The Witness',
    'Speak with two villagers',
    'witness',
    2,
    135,
    75,
    'The courier did not flee the village. She lives between the notes of the bell. Two witnesses heard what she asked for when it broke.',
    'Visit two different people. Ask them about the courier and the cost of the bell.',
  ],
  [
    'A Bridge of Sound',
    'Raise a lookout',
    'lookout',
    1,
    145,
    85,
    'The courier wants the village to hear every lost name. Build a sounding board above the road. The storm lords will come when they hear it.',
    'Build a lookout from wood and ore. You can jump onto it or drop through it.',
  ],
  [
    'The Toll Collector',
    'Defeat a road boss',
    'boss',
    1,
    225,
    125,
    'One of the mountain’s collectors carries a book of unpaid debts. The last page says a willing witness can end the bargain. The witness must carry the memories alone.',
    'Look for a boss on the map. Bosses lose their armor at the displayed damage target.',
  ],
  [
    'One Last Ring',
    'Choose the bell’s fate',
    'choice',
    1,
    250,
    150,
    'At dawn the clapper fits back into place. You could ring the bell once, return the names to everyone and let the storms come. Or carry them yourself and leave the villages sheltered.',
    'Choose here. People you meet will remember your decision.',
  ],
  [
    'After the Echo',
    'Help three villagers',
    'visits',
    3,
    150,
    80,
    'The road is full of stories that never reached the register. Listen for what has changed and bring news to three different people.',
    'Speak to three different townsfolk along the road.',
  ],
  [
    'The Long Patrol',
    'Defeat 4 spirits',
    'beast',
    4,
    150,
    70,
    'A new litter of spirits is following the old brass trail. The traders need a clear road.',
    'Knock wild spirits out or drive them into the ravines.',
  ],
].map(([name, text, type, goal, xp, gold, story, hint]) => ({
  name,
  text,
  type,
  goal,
  xp,
  gold,
  story,
  hint,
}))

export const recipes = [
  { key: 'tonic', name: 'Brew tonic', cost: { herb: 2 }, tip: 'Drink to remove 40% damage.' },
  { key: 'camp', name: 'Pitch camp', cost: { wood: 3 }, tip: 'Set your return point here.' },
  {
    key: 'lookout',
    name: 'Build lookout',
    cost: { wood: 3, ore: 1 },
    tip: 'A raised platform everyone can use.',
  },
  {
    key: 'shard',
    name: 'Forge bell shard',
    cost: { ore: 2, ash: 1 },
    tip: 'Permanently raise your power by 3%, up to five shards.',
  },
  {
    key: 'forge',
    name: 'Build workshop',
    cost: { wood: 5, ore: 3 },
    tip: 'Brew for one herb near this forge.',
  },
]
export const stock = [
  ['wood', 5],
  ['ore', 8],
  ['herb', 4],
  ['tonic', 12],
  ['ash', 22],
]
export const names = {
  wood: 'Wood',
  ore: 'Ore',
  herb: 'Herbs',
  tonic: 'Tonic',
  ash: 'Spirit ash',
  shard: 'Bell shard',
  chest: 'Open chest',
  shop: 'Trade',
  camp: 'Camp',
  forge: 'Workshop',
  lookout: 'Lookout',
}
export const distance = (x) =>
  Math.abs(Math.round(x / 20)) + ' m' + (Math.abs(x) < 10 ? '' : x < 0 ? ' W' : ' E')
export const width = 1080
export const indexOf = (x) => Math.floor((x + width / 2) / width)
export const elevation = (dy) =>
  Math.abs(dy) < 75 ? '' : (dy < 0 ? '↑ ' : '↓ ') + Math.round(Math.abs(dy) / 20) + ' m'
export const levelName = (y) => (y < 95 ? 'Cloudwalk' : y > 760 ? 'Crystal Caves' : 'Road')
export const ladderRange = 54
export function ladderAt(region, x, y, direction = 0) {
  let best
  for (const rail of region.ladders) {
    if (Math.abs(x - rail.x) > ladderRange || y < rail.top - 6 || y > rail.bottom + 6) continue
    if ((direction < 0 && y <= rail.top) || (direction > 0 && y >= rail.bottom)) continue
    if (!best || Math.abs(x - rail.x) < Math.abs(x - best.x)) best = rail
  }
  return best
}
export const bossGoal = (lv) => 170 + lv * 9
export const peoples = [
  [
    'herbalist',
    'Keeps a dried lily in the empty bed. Tender, stubborn, speaks in very short observations. Wants to find the missing sister.',
  ],
  [
    'trader',
    'Once sold a memory for a little flour. A tireless gossip, generous in secret. Wants to buy it back.',
  ],
  ['smith', 'A practical smith who worked on the village bell. Knows what the council paid the mountain.'],
  [
    'sword teacher',
    'Escorted the lost courier and abandoned the order. Dry wit, polite even to foes. Distrusts the council.',
  ],
  [
    'captain',
    'Voted for the old bargain. Proud and haunted. Would rather face a dragon than admit who was sacrificed.',
  ],
  [
    'oracle',
    'Hears a forgotten person every time it rains. Fiercely curious and impatient. Knows the storm is also a prison.',
  ],
]
const first = [
  'Sora',
  'Toma',
  'Koh',
  'Aki',
  'Mio',
  'Nori',
  'Maki',
  'Oto',
  'Kiri',
  'Yori',
  'Shin',
  'Izu',
  'Shio',
  'Rin',
  'Umi',
  'Kaya',
  'Ren',
  'Matsu',
  'Hato',
  'Kinu',
  'Asa',
  'Tsuna',
  'Hoji',
]
const place = [
  'Willow',
  'Fox',
  'Cinder',
  'Ivory',
  'Bell',
  'Moss',
  'Cedar',
  'Rain',
  'Hollow',
  'Frost',
  'Dusk',
  'Red',
]
const beasts = ['Ashpaw', 'Mistfang', 'Embermane', 'Iron Tusk', 'Hollow King', 'Storm Dragon']
export function sample(seed, i, n) {
  let x = Math.imul(i, 0x45d9f3b) ^ Math.imul(n, 0x159a55e5) ^ seed
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d)
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}
export class Landscape {
  constructor(seed) {
    this.seed = seed
    this.cache = new Map()
  }
  roll(i, n) {
    return sample(this.seed, i, n)
  }
  settlement(i) {
    return (
      i === -1 ||
      (Math.abs(i) > 2 && ((i % 5) + 5) % 5 === 2 + Math.floor(this.roll(Math.floor(i / 5), 301) * 2))
    )
  }
  biome(i) {
    return Math.abs(i) <= 1
      ? 0
      : Math.abs(i) === 2
        ? i < 0
          ? 1
          : 2
        : Math.floor(this.roll(Math.floor(i / 3), 402) * 3)
  }
  get(i) {
    if (this.cache.has(i)) return this.cache.get(i)
    const roll = (n) => this.roll(i, n),
      pick = (a, n) => a[Math.floor(roll(n) * a.length)]
    const x = width * i,
      biome = this.biome(i)
    const town = this.settlement(i)
    const boss = Math.abs(i) === 2 || (Math.abs(i) > 2 && !town && Math.abs(i) % 5 === 1)
    // Working land and watch posts flank the markets, with dens in the stretches between them.
    const district = !i
      ? 'shrine'
      : town
        ? 'market'
        : boss
          ? 'stronghold'
          : this.settlement(i - 1)
            ? biome === 2
              ? 'quarry'
              : 'garden'
            : this.settlement(i + 1)
              ? 'watch'
              : 'wild'
    const wild = district === 'wild'
    const species = biome
    const name =
      i === 0
        ? 'Sunset Shrine'
        : i === -1
          ? 'Reedmarket'
          : town
            ? pick(place, 8) + pick([' Town', ' Wharf', ' Market'], 11)
            : boss
              ? i === 2
                ? 'Thunder Pass'
                : i === -2
                  ? 'Old Wall'
                  : pick(place, 5) + ' Keep'
              : i === 1
                ? 'Ashpaw Hollow'
                : pick(place, 5) +
                  {
                    watch: ' Gate',
                    garden: ' Gardens',
                    quarry: ' Quarry',
                    wild: [' Woods', ' Marsh', ' Ridge'][species],
                  }[district]
    const danger = Math.min(38, Math.floor(Math.abs(i) * 1.3) + 1)
    const y = i === 0 ? 580 : i === -1 ? 574 : Math.round(505 + roll(10) * 138)
    const gap = !town && Math.abs(i) > 1 && roll(7) < 0.54 ? 100 + Math.floor(roll(8) * 126) : 0
    const a = x - width / 2,
      b = x + width / 2 - gap
    const path = [a, b, y, 0]
    const platforms = [path],
      props = [],
      nodes = [],
      residents = []
    const shelf = (cx, len, h) => platforms.push([Math.round(cx - len / 2), Math.round(cx + len / 2), h, 1])
    const prop = (atlas, frame, dx, h, yy = y) => props.push({ atlas, frame, x: x + dx, y: yy, h })
    const node = (type, dx, yy = y) =>
      nodes.push({ type, id: i + ':' + nodes.length, x: Math.round(x + dx), y: yy })
    const person = (dx, kind, lv, skin, label, job, py = y, slot = residents.length) => {
      const id = -(1 + (i >= 0 ? i * 2 : -i * 2 - 1) * 8 + slot)
      while (residents.some((other) => other.level === lv)) lv++
      let unique = first.indexOf(label)
      while (skin < 10 && residents.some((other) => other.name === label))
        label = first[++unique % first.length]
      const beast = skin >= 10
      residents.push({
        id,
        kind,
        skin,
        level: lv,
        name: label,
        home: x + dx,
        homeY: py,
        role: job,
        district,
        region: i,
        beast,
        boss: skin >= 13,
        persona: beast
          ? 'A proud territorial mountain spirit, speaks in sensory fragments. Hoards old brass.'
          : peoples[job][1],
      })
    }
    if (i === 0) {
      const h1 = 374 + Math.floor(roll(42) * 38),
        h2 = 328 + Math.floor(roll(43) * 19)
      const left = -344 + Math.floor(roll(60) * 46),
        right = 325 + Math.floor(roll(62) * 70)
      shelf(x + left, 220 + roll(13) * 52, h1)
      shelf(x + right, 201 + roll(9) * 55, h2)
      prop('props', 2, -482, 159)
      prop('props', 1, 485, 103)
      node('wood', -240)
      node('herb', 128)
      node('ore', 412)
      person(left, 2, 3, -1, 'Nami', 0, h1)
      person(right, 3, 9, -1, 'Rook', 3, h2)
      person(274, 1, 5, -1, 'Goro', 2)
    } else if (town) {
      // The forge faces the working land. Its roof, flames, ore and smith
      // move together when a settlement grows on the other side of a pass.
      const dir =
        i === -1 || (!this.settlement(i + 1) && Math.abs(i + 1) % 5 !== 1 && roll(302) < 0.62) ? 1 : -1
      const square = i === -1 ? 0 : Math.round(roll(303) * 54) - 27
      const street = (dx) => square + dir * dx
      prop('town', 2, street(-375), 305)
      prop('town', 0, street(-87), 220)
      prop('town', 3, street(187), 223)
      prop('town', 1, street(420), 197)
      prop('props', 2, street(50), 157)
      node('shop', street(-87))
      node('forge', street(187))
      node('wood', street(345))
      node('herb', street(-230))
      shelf(x + street(-376), 210, y - 291)
      shelf(x + street(185), 183, y - 210)
      node('chest', street(-376), y - 291)
      for (let k = 0; k < 3; k++) {
        const role = k
        person(
          street([-302, -44, 242][k]),
          [2, 3, 1, 0, 1, 2][role],
          i === -1 ? [1, 4, 7][k] : danger + role * 2 + 1,
          role,
          i === -1 ? ['Pip', 'Mori', 'Anko'][k] : first[(Math.abs(i) * 7 + k * 3) % first.length],
          role,
        )
      }
    } else {
      const count = 1 + Math.floor(roll(51) * 3)
      for (let k = 0; k < count; k++) {
        const cx = a + 132 + ((b - a - 264) * (k + roll(k + 44) * 0.48)) / count
        shelf(cx, 165 + roll(26 + k) * 115, y - 139 - Math.round(roll(k + 22) * 99))
      }
      if (roll(2) < 0.55) shelf(x - 50, 170 + Math.round(80 * roll(3)), y - 335)
      const ledge = platforms.at(-1)
      node('chest', (ledge[0] + ledge[1]) / 2 - x, ledge[2])
      const dx = b - x - 95
      prop('props', roll(15) > 0.5 ? 2 : 1, -455, 95 + Math.floor(roll(64) * 67))
      if (boss) prop('town', 5, 25, 305)
      else prop('props', 0, dx - 81, 140 + roll(20) * 140)
      node('wood', -320)
      node('ore', dx)
      node('herb', -60)
      if (!boss) {
        if (wild) {
          const den = 120 + Math.floor(roll(33) * 54)
          person(den, [3, 2, 1][species], danger + species, 10 + species, beasts[species], -1)
          if (Math.abs(i) > 3 && roll(35) < 0.48)
            person(den - 226, [3, 2, 1][species], danger + species + 2, 10 + species, beasts[species], -1)
        } else {
          const role = district === 'garden' ? 0 : district === 'quarry' ? 2 : 4
          const jobName = first[(Math.abs(i) * 5 + (i < 0 ? 2 : 0)) % first.length]
          const point = role === 0 ? -264 : role === 2 ? 181 : 130
          person(point, [2, 3, 1, 0, 1, 2][role], danger + role + 1, role, jobName, role, y, 1)
          if (role === 0) {
            node('herb', -185)
            node('herb', 73)
          }
          if (role === 2) {
            node('ore', -120)
            node('ore', 36)
            prop('town', 3, -276, 175)
          }
          if (role === 4) prop('town', 5, -225, 205)
        }
      } else {
        const tier = Math.abs(i) === 2 ? (i === 2 ? 3 : 4) : 5
        person(30, 1, danger + 5 + (tier - 3) * 3, 10 + tier, beasts[tier], -1)
      }
    }
    // Add paths after the old nodes and residents so their saved IDs never shift.
    // Adjacent chunks always leave jumpable gaps along both outer routes.
    const side = i === 0 || roll(701) < 0.5 ? -1 : 1
    const shaft = i === 0 ? -142 : side * Math.round(104 + roll(702) * 108)
    const sky = -238 + Math.round(roll(703) * 108 - 54)
    const cave = 1340 + Math.round(roll(704) * 110 - 55)
    const ledge = (left, right, yy, type) => {
      const p = [x + left, x + right, yy, type]
      platforms.push(p)
      return p
    }
    const edge = (n) => 32 + Math.round(roll(n) * 68)
    const upper = ledge(-540 + edge(705), 540 - edge(706), sky, 2)
    const lower = ledge(-540 + edge(707), 540 - edge(708), cave, 3)
    const lookout = sky - 181 - Math.round(roll(709) * 49)
    const far = -side * (285 + Math.floor(roll(710) * 63))
    const middle = Math.round((sky + y) / 2)
    const mine = Math.round((y + cave) / 2)
    const step = (dx, length, yy) => {
      const left = Math.max(-530, Math.min(530 - length, dx - Math.round(length / 2)))
      return ledge(left, left + length, yy, 4)
    }
    // Branch around the central ladder. Vary the direction of the switchbacks.
    const span = (n, low, high) => low + Math.floor(roll(n) * (high - low))
    const canopy = Math.round((sky + middle) / 2)
    const cavernStep = Math.round((mine + cave) / 2)
    step(far, span(717, 234, 355), lookout)
    step(far + side * 63, span(718, 220, 369), canopy)
    step(shaft - side * 96, span(719, 330, 477), middle)
    step(shaft + side * 139, span(720, 231, 326), Math.round((mine + y) / 2) + 39)
    step(shaft - side * 125, span(721, 409, 516), mine)
    step(far, span(722, 265, 363), cavernStep)
    const ladders = [
      { x: x + shaft, top: sky, bottom: cave },
      { x: x + far, top: lookout, bottom: sky },
      { x: x + far, top: cavernStep, bottom: cave },
    ]
    // Side routes alternate between hanging ropes, broken steps and high groves.
    if (town || roll(723) > 0.62) {
      ladders.push({ x: x + far + side * 86, top: sky, bottom: canopy, rope: true })
      step(side * 357, span(724, 196, 278), sky - 144)
      node('herb', side * 357, sky - 144)
    } else if (boss || roll(724) > 0.46) {
      const sideY = mine - span(725, 127, 185)
      step(far, span(726, 180, 252), sideY)
      ladders.push({ x: x + far, top: sideY, bottom: cavernStep, rope: true })
      node('herb', far + side * 66, sideY)
    } else if (i !== 0) {
      step(side * 352, 195, canopy + 53)
      node('ore', side * 352, canopy + 53)
    }
    // Keep the center clear for arrivals and leave a landmark at each landing.
    if (i === 0 || boss || town) prop('town', 5, side * 330, 193, sky)
    else prop('props', roll(728) < 0.5 ? 1 : 2, side * 360, 149, sky)
    prop('props', 1, side * 376, 95, cave)
    node('chest', far, lookout)
    node('herb', side * 39, middle)
    node('wood', -side * 375, sky)
    node('ore', shaft - side * 199, mine)
    node('ore', side * 289, cave)
    if (roll(712) < 0.48 || !i) node('chest', far + side * 66, Math.round((mine + cave) / 2))
    const nextLevel = (base) => {
      while (residents.some((r) => r.level === base)) base++
      return base
    }
    if (i === 0 || district === 'watch' || (town && i !== -1)) {
      const job = i === 0 ? 5 : district === 'watch' ? 3 : 4
      person(
        side * 280,
        job - 3,
        nextLevel(danger + 8),
        job,
        i === 0 ? 'Sora' : pick(first, 716),
        job,
        sky,
        i === 0 ? 3 : 5,
      )
    }
    if (i === 0 || district === 'quarry' || (wild && roll(715) < 0.5)) {
      const spirit = biome === 2 ? 2 : 1
      person(
        side * 274,
        [3, 2, 1][spirit],
        nextLevel(danger + 4),
        10 + spirit,
        beasts[spirit],
        -1,
        cave,
        i === 0 ? 4 : 6,
      )
    }
    if (town)
      person(-side * 230, 1, nextLevel(danger + 5), 2, i === -1 ? 'Kaya' : pick(first, 754), 2, cave, 6)
    const data = {
      i,
      a,
      b,
      y,
      name,
      town,
      boss,
      biome,
      district,
      path,
      platforms,
      props,
      nodes,
      residents,
      ladders,
      upper,
      lower,
    }
    this.cache.set(i, data)
    if (this.cache.size > 600) this.cache.delete(this.cache.keys().next().value)
    return data
  }
  at(x) {
    return this.get(indexOf(x))
  }
  nearby(x, d = 1) {
    const i = indexOf(x),
      all = []
    for (let k = i - d; k <= i + d; k++) all.push(this.get(k))
    return all
  }
}
