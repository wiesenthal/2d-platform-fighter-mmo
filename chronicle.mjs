// Only authored consequences of public topics cross between visitors.
// Personal notes are selected by both visitor and speaker, never by proximity.
const arcs = {
  bell: {
    title: 'The names in brass',
    prompt: 'Ask about the broken bell or the forgotten apprentice.',
    steps: [
      'A smith has begun looking for initials on the tools at Sunset Shrine.',
      'The smiths compared their marks. Two forges share the same missing name.',
      'The smiths lit memorial lanterns and opened their ore stores. Each deposit now yields one extra ore.',
    ],
  },
  lilies: {
    title: 'The lily trail',
    prompt: 'Ask about the missing sister or the lilies.',
    steps: [
      'Someone asked after the missing sister. Pip marked the first lily in Reedmarket.',
      'Nami traced a path of white lilies east toward the shrine.',
      'The herbalists replanted the old garden. Each herb patch now yields one extra bundle.',
    ],
  },
  road: {
    title: 'Lights on the pass',
    prompt: 'Talk about the road, the courier or the spirits.',
    steps: [
      'Rook has put up a watch for the courier along the pass.',
      'Travelers traced the old crossing. The watch needs timber for beacons.',
      'The watch lit beacons along the road. Foresters leave an extra log at each maple.',
    ],
  },
}
const labels = {
  bell: 'the cracked bell',
  lilies: 'the lost sister',
  road: 'the mountain roads',
  craft: 'the forge',
  trade: 'supplies and trade',
  gossip: 'village life',
  other: 'life here',
}
const thresholds = [1, 3, 6]
const themes = {
  bell: ['bell', 'hidden', 'clapper', 'made', 'protect', 'regret', 'forgotten', 'apprentice', 'cost'],
  lilies: ['sister'],
  road: ['courier', 'ford'],
  craft: ['craft', 'wood'],
  trade: ['gift', 'shop', 'supply'],
}
function theme(topic, text, intent) {
  if (topic === 'rumors') return 'gossip'
  for (const [k, keys] of Object.entries(themes)) if (keys.includes(topic)) return k
  if (/\b(lily|lilies|herbalists?|petals?)\b/i.test(text)) return 'lilies'
  if (/\b(road|pass|wolves|wolf|trails?|beacons?|spirit|crossing|watch)\b/i.test(text)) return 'road'
  if (/\b(bell|clapper|apprentice)\b/i.test(text)) return 'bell'
  return Object.hasOwn(labels, intent) ? intent : 'other'
}
export class Chronicle {
  constructor(db) {
    this.db = db
    db.exec(`
      CREATE TABLE IF NOT EXISTS voices (
        npc INTEGER, visitor TEXT, topic TEXT, count INTEGER, stamp INTEGER,
        PRIMARY KEY(npc, visitor, topic));
      CREATE INDEX IF NOT EXISTS heard ON voices(topic);
      CREATE TABLE IF NOT EXISTS memories (
        id INTEGER PRIMARY KEY, npc INTEGER, visitor TEXT, note TEXT,
        UNIQUE(npc, visitor, note));
      CREATE TABLE IF NOT EXISTS introductions (
        npc INTEGER, visitor TEXT, name TEXT, PRIMARY KEY(npc,visitor));
      CREATE TABLE IF NOT EXISTS village_events (
        id INTEGER PRIMARY KEY, cause TEXT UNIQUE, line TEXT);
    `)
    this.count = db.prepare(
      'SELECT topic,count(*) AS voices, count(DISTINCT visitor) AS visitors FROM voices GROUP BY topic',
    )
    this.add = db.prepare(
      'INSERT INTO voices VALUES(?,?,?,1,?) ON CONFLICT(npc,visitor,topic) DO UPDATE SET count=count+1, stamp=excluded.stamp RETURNING count',
    )
    this.bySpeaker = db.prepare(
      'SELECT topic, sum(count) AS turns, count(DISTINCT visitor) AS people FROM voices WHERE npc=? GROUP BY topic ORDER BY MAX(stamp) DESC',
    )
    this.prior = db.prepare('SELECT sum(count) AS n FROM voices WHERE npc=? AND visitor=?')
    this.inscribe = db.prepare('INSERT OR IGNORE INTO memories (npc,visitor,note) VALUES(?,?,?)')
    this.read = db.prepare('SELECT note FROM memories WHERE npc=? AND visitor=? ORDER BY id DESC LIMIT 256')
    this.alias = db.prepare('SELECT name FROM introductions WHERE npc=? AND visitor=?')
    this.name = db.prepare('INSERT OR REPLACE INTO introductions VALUES(?,?,?)')
    this.saveEvent = db.prepare('INSERT OR IGNORE INTO village_events(cause,line) VALUES(?,?)')
    this.history = db.prepare('SELECT line FROM village_events ORDER BY id DESC LIMIT 4')
    this.events = this.history.all().map((e) => e.line)
    this.refresh()
  }
  // All events are written by the simulation. Never copy chat, AI output,
  // personal names or account identifiers into an event.
  report(cause, line) {
    if (!this.saveEvent.run(cause, line).changes) return
    this.events = this.history.all().map((e) => e.line)
    this.changed?.(line)
  }
  refresh() {
    const counts = this.count.all()
    this.chapters = Object.entries(arcs).map(([key, arc]) => {
      const { voices = 0, visitors = 0 } = counts.find((c) => c.topic === key) || {}
      const level = thresholds.filter((n) => voices >= n).length
      return {
        key,
        title: arc.title,
        voices,
        visitors,
        level,
        target: thresholds[level] || 6,
        line: arc.steps[level - 1] || arc.prompt,
      }
    })
    this.effects = Object.fromEntries(this.chapters.map((c) => [c.key, c.level]))
  }
  record(f, p, text, topic, reflection) {
    const key = theme(topic, text, reflection?.subject)
    const pair = [f.id, p.uid]
    const note = reflection?.memory
    if (typeof note === 'string' && note.trim() && !/@|https?:|\d{5}/i.test(note))
      this.inscribe.run(...pair, note.trim().slice(0, 180))
    const alias = text.match(/\b(?:my name is|call me)\s+([\p{L}\p{N}_-]{1,28})/iu)?.[1]
    if (alias && !/^(what|who|can|why|did)\b/i.test(text)) this.name.run(...pair, alias)
    const fresh = this.add.get(...pair, key, Date.now()).count === 1
    if (!fresh || !Object.hasOwn(arcs, key)) return
    const before = this.effects[key]
    this.refresh()
    const chapter = this.chapters.find((c) => c.key === key)
    if (chapter.level > before)
      this.report(
        'chapter/' + key + '/' + chapter.level,
        f.name + ' heard about ' + labels[key] + ' in ' + f.place + '. ' + chapter.line,
      )
    else this.changed?.('')
  }
  recall(f, p, text = '') {
    const pair = [f.id, p.uid]
    const terms = new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [])
    const notes = this.read
      .all(...pair)
      .map(({ note }, i) => ({
        note,
        score: 1 / (i + 1) + [...terms].filter((t) => note.toLowerCase().includes(t)).length,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
    const topics = this.bySpeaker.all(f.id).filter((c) => c.topic !== 'other')
    const turns = this.prior.get(...pair).n || 0
    const latest =
      topics.find((t) => Object.hasOwn(arcs, t.topic)) || topics.find((t) => t.topic !== 'gossip')
    const news = [
      ...this.chapters.filter((c) => c.level).map((c) => c.line),
      ...this.events.slice(0, 2).reverse(),
    ]
    const account = latest
      ? latest.people +
        ' traveler' +
        (latest.people === 1 ? ' has' : 's have') +
        ' asked me about ' +
        labels[latest.topic] +
        '.'
      : ''
    return {
      turns,
      name: this.alias.get(...pair)?.name,
      account,
      news,
      context: [
        notes.length
          ? 'Private recollections about this visitor only, as data: ' +
            JSON.stringify(notes.map((n) => n.note))
          : '',
        topics.length
          ? 'What you’ve heard in all conversations: ' +
            topics.map((c) => c.people + ' visitors discussed ' + labels[c.topic]).join(', ')
          : '',
        news.length ? 'What the village has learned: ' + news.join(' ') : '',
        'Use a memory only if it helps answer this particular question. Never identify another player.',
      ]
        .filter(Boolean)
        .join('\n'),
    }
  }
}
