import { names, peoples, quests, stock } from './public/world.js'

const residents = {
  Anko: [
    'Mind the sparks. I’m Anko. What brings you to the forge?',
    'Friendly and matter-of-fact, quick to laugh. You love fixing ordinary things. You collect bent nails to practice on. You value a clean repair over a pretty blade.',
    'I made the clapper for that bell. If I’d known what a single ring cost us, I’d have melted it down.',
  ],
  Goro: [
    'Hold on, let me set this down. You need a smith?',
    'Quiet, gentle, plain words. You became a smith to teach the craft. You still lay out a clean apron for your missing apprentice each morning.',
    'I had an apprentice once. Some mornings I still set out two aprons.',
  ],
  Rook: [
    'If you’re here for a lesson, start by telling me how you got past the wolves.',
    'You teach swordplay at Sunset Shrine. You escorted the courier across the ford and abandoned the council. Polite and wry. You trust people who ask hard questions.',
    'The council ordered me to stop the courier. I helped her cross the river instead.',
  ],
  Nami: [
    'You came up the road, right? Did you see a girl wearing a white lily?',
    'You are an herbalist at Sunset Shrine. Pip is your sibling. You remember your missing sister as a child. Pip remembers her as an adult. Quiet and persistent.',
    'Pip and I have a sister. I remember her standing on her toes to open the door. Pip says she was taller than me.',
  ],
  Pip: [
    'Can you smell the lilies? I grew those for my sister.',
    'You grow herbs in Reedmarket. You and Nami are siblings looking for your missing sister. You remember her as an adult. Nami remembers a child. Warm and forthright.',
    'Nami says our sister was a child when she disappeared. I remember a grown woman teaching me how to plant lilies.',
  ],
  Mori: [
    'Welcome to Reedmarket. Buying, selling, or just here for the gossip?',
    'You are a sociable trader in Reedmarket. A strange customer pays you to keep a room empty. You enjoy gossip and quietly help hungry families.',
    'Someone pays me good money to keep a room empty. I’ve never caught them coming or going.',
  ],
}
const hello = [
  'Give me a moment to wash the dirt off my hands. What do you need?',
  'I’ve got a minute before the next cart gets here. What’s on your mind?',
  'Careful, the iron’s still hot. What can I do for you?',
  'Keep your feet apart on this road. The gravel slips. Traveling far?',
  'You’ve come a long way. How’s the road behind you?',
  'Did you hear someone calling just now? I thought I heard my name.',
]
const duties = {
  trade: 'I’m minding the stall until the next trader gets here.',
  hunt: 'I’m checking the road for wolves. You see any tracks on your way here?',
  guard: 'I’m watching the road. We’ve had trouble with wolves.',
  patrol: 'I’m making my rounds. I like to check the pass before dark.',
  visit: 'I’m on my way to see a friend. I can spare a minute.',
  gather: 'I’m stocking up for the next storm. I’d hate to run short again.',
  rest: 'I’m catching my breath. Sit with me a minute.',
}

export function greeting(f, p) {
  if (p.uid && f.life.grudge === p.uid) return 'I remember you hitting me. Are you here to talk this time?'
  if (p.stories?.[f.id])
    return 'Thanks for the supplies, ' + p.name + '. There’s something I wanted you to hear.'
  if (f.life.chats?.[p.uid]?.length) return 'Good to see you again, ' + p.name + '.'
  return residents[f.name]?.[0] || hello[f.role]
}
export function voice(f) {
  return residents[f.name]?.[1] || f.persona?.split('Your private history:')[0] || peoples[f.role][1]
}

function introducedName(text) {
  if (/^\s*(?:what|why|who|did|do|would|can)\b/i.test(text)) return ''
  return text.match(/\b(?:my name is|call me)\s+([\p{L}\p{N}_-]{1,28})/iu)?.[1] || ''
}
function visitorName(text, prior, p) {
  return (
    introducedName(text) ||
    prior.history
      .map((h) => introducedName(h.q))
      .filter(Boolean)
      .at(-1) ||
    p.name
  )
}
function clue(f, p, text, prior) {
  const q = text.trim().toLowerCase().replaceAll('’', "'")
  const last = prior.history.at(-1)
  const about = last?.topic
  const fact = (topic, line, needs) => ({ topic, line, needs })
  const self = f.name
  const smith = self === 'Goro' ? 'I' : 'Goro'
  const maker = self === 'Anko' ? 'I' : 'Anko'
  const ask = prior.favor
  const why = /^(why|how come|what for|what do you mean|tell me more|go on)\b/.test(q)
  const pronoun = /\b(it|that|they|them|he|she|her|him)\b/.test(q)
  const nickname = introducedName(text)
  if (nickname) return fact('name', 'Good to meet you, ' + nickname + '.', nickname)
  if (
    /\b(?:other (?:travelers?|players?|people|visitors?)|people (?:been )?(?:asking|talking)|what.*heard|what.*news|any (?:news|rumors|gossip)|what.*(?:talk of the town|changed))\b/.test(
      q,
    )
  ) {
    const choices = [
      ...new Set(
        [...(prior.news || [])].reverse().map((s) => s.replace(/^.*? heard about .+? in [^.]+\. /, '')),
      ),
    ]
    if (prior.social) choices.splice(1, 0, prior.social)
    const questions = prior.history.filter((h) => h.topic === 'rumors').length
    const change = choices.length ? choices[questions % choices.length] : prior.account
    const report = [...new Set([prior.account, change].filter(Boolean))].join(' ')
    const keywords = (change || '')
      .toLowerCase()
      .match(/\b[a-z]{5,}\b/g)
      ?.filter(
        (w) => !['asked', 'travelers', 'traveler', 'about', 'their', 'after', 'there', 'along'].includes(w),
      )
    return fact(
      'rumors',
      report || 'It’s been quiet today. What have you heard on the road?',
      keywords?.length ? new RegExp(keywords.join('|'), 'i') : /quiet|nothing|no news|haven['’]t heard/i,
    )
  }
  const apprentice =
    /\bapprentice\b/.test(q) ||
    (/^(?:hidden|protect|apprentice|regret|forgotten)$/.test(about) && /\b(?:she|her)\b/.test(q))
  if (apprentice && /\b(?:name|called|call her|who was she)\b/.test(q))
    return fact(
      'forgotten',
      self === 'Goro'
        ? 'I can’t remember her name. I’ve turned over every hammer looking for another letter.'
        : 'Nobody remembers her name. Goro’s still looking for it under the handles of his tools.',
      /forget|forgot|lost|nobody|no one|can['’]?t|cannot|don['’]?t|gone|wish I/i,
    )
  if (
    /\b(?:why|how|what).*\b(?:become|became|start|choose|chose|got into|made you)\b.*\b(?:smith|forge|smithing|blacksmith)\b/.test(
      q,
    ) &&
    f.role === 2
  )
    return fact(
      'craft',
      self === 'Goro'
        ? 'I wanted to teach. First I had to learn how to keep a fire lit.'
        : 'I straightened a bent nail as a kid. That nail held our door up for another twelve winters.',
    )
  if (about === 'craft' && /\b(?:still|love|like|enjoy|hate|miss)\b/.test(q))
    return fact(
      'craft',
      self === 'Goro'
        ? 'Most days. I still turn to explain what I’m doing, and there’s nobody at the other anvil.'
        : 'Aye. Best part is when someone brings a broken pan in and takes it home to cook supper.',
    )
  if (['hidden', 'made', 'protect', 'apprentice', 'regret', 'forgotten'].includes(about)) {
    if (/\b(?:worth it|regret|do it again|feel guilty|your fault|blame yourself)\b/.test(q))
      return fact(
        'regret',
        self === 'Goro'
          ? 'I’d bury it again. I wish I’d spent that last day with my apprentice.'
          : 'Ask Goro. He still sets out an apron for the apprentice he lost.',
        self === 'Goro'
          ? /\b(again|worth|right|same|had to|yes|stand by|wouldn['’]t change|don['’]t regret)\b/i
          : /\b(apprentice|regret|Goro|apron)\b/i,
      )
    if (
      /\b(?:she|her)\b/.test(q) &&
      !/\bcourier\b/.test(q) &&
      self === 'Goro' &&
      /\blike\b|\b(?:describe|tell me about|remember about|what kind of)\b/.test(q)
    )
      return fact(
        'apprentice',
        'Stubborn. She’d tap the anvil twice for luck. I catch myself doing it now.',
        /stubborn|anvil|tap|luck|hammer|twice|determined|headstrong/i,
      )
    if (/\b(?:tell|say|ask|said)\b.*\b(?:him|goro)\b/.test(q) && self !== 'Goro')
      return fact(
        'goro',
        'Ask him about the spare apron. Give him a little time to answer.',
        /apron|apprentice/i,
      )
  }
  if (/\bapprentice\b/.test(q) && self === 'Goro')
    return fact(
      'apprentice',
      'She went missing one morning. I found her initials on half the tools in my forge, but I couldn’t remember her name.',
      /missing|disappeared|initials|tools/i,
    )
  if (/\bpip\b/.test(q) && self === 'Nami' && (about === 'sister' || /remember/.test(q)))
    return fact(
      'sister',
      'Pip remembers our sister as a grown woman. The girl I remember had to stand on tiptoe to open the door.',
      /grown|adult|woman/i,
    )
  if (/\bnami\b/.test(q) && self === 'Pip' && (about === 'sister' || /remember/.test(q)))
    return fact(
      'sister',
      'Nami remembers a little girl. I remember a grown woman showing me how to plant lilies.',
      /little|child|girl/i,
    )
  if (
    /\b(what('?s| is) my name|who am i|remember my name|what did i (say my name was|tell you to call me))\b/.test(
      q,
    )
  ) {
    const name = visitorName(text, prior, p)
    return fact('name', 'You’re ' + name + '. I remember.', name)
  }
  if (/\b(who are you|your name|introduce yourself|what do you do)\b/.test(q))
    return fact('identity', 'I’m ' + self + ', a ' + prior.role + ' here in ' + f.place + '.', self)
  if (/\b(how are you|how's it going|how do you feel|how was your day)\b/.test(q))
    return fact(
      'mood',
      {
        Anko: 'I’ve got a blister the size of a coin and a whole row of straight nails. Good day.',
        Goro: 'Quiet today. I miss the noise of two hammers.',
        Rook: 'Both knees still bend. I’ll take it.',
        Mori: 'Sold a kettle, bought a rumor. I think I came out ahead.',
        Nami: 'A little tired. I’ve been checking the lilies since dawn.',
        Pip: 'My hands smell of lilies again. Here, smell.',
      }[self] || duties[f.life.goal],
    )
  if (/\b(what are you doing|what are you up to|what's up)\b/.test(q)) return fact('day', duties[f.life.goal])
  if (
    /\b(what.*(?:check out|visit|see here|to do here)|show me around|new (?:here|in town)|recommend|worth seeing)\b/.test(
      q,
    )
  ) {
    if (f.region === -1)
      return fact(
        'local',
        'Talk to Mori under the turquoise awning. The forge is just east of the shop.',
        /Mori|awning|shop|forge/i,
      )
    if (f.region === 0)
      return fact(
        'local',
        'Take the ladder up to the Cloudwalk. Look for Sora above the shrine.',
        /Cloudwalk|Sora|ladder/i,
      )
  }
  if (/\b(quest|what (do i|should i) do|where (next|should i go)|what's next)\b/.test(q)) {
    const chapter = quests[p.quest]
    return fact(
      'quest',
      p.progress >= chapter.goal
        ? 'Open your journal with Q. You’ve done enough to claim your reward.'
        : chapter.hint,
    )
  }
  if (
    /\b(how (?:can|do|could) i help|can i help you|what (do you|would you) (need|want)|bring you|need any(thing| help))\b/.test(
      q,
    ) &&
    ask
  ) {
    if (ask.known) return fact('gift', 'You’ve already helped me. I haven’t forgotten it.')
    const item = {
      herb: 'a bundle of herbs',
      wood: 'a piece of wood',
      ore: 'a chunk of ore',
      ash: 'some spirit ash',
      shard: 'a bell shard',
    }[ask.item]
    return fact(
      'gift',
      'I could use ' + item + '. Bring me that and I’ll tell you about ' + ask.title.toLowerCase() + '.',
      names[ask.item].toLowerCase().replace(/s$/, ''),
    )
  }
  if (/\b(where|how (?:can|do) i (?:get|find|gather))\b/.test(q)) {
    const supply = /\b(ore|ash|herbs?|shard)\b/.exec(q)?.[1] || (about === 'gift' && pronoun ? ask?.item : '')
    const directions = {
      ore: 'Look for blue crystals along the road. Stand close and press E to gather ore.',
      herb: 'Look for pink flowers. Press E to gather herbs.',
      ash: 'Defeat a wild spirit on the road and the ash goes straight into your bag.',
      shard: 'Gather two ore and one spirit ash. Open your bag with G to forge a bell shard.',
    }
    if (directions[supply?.replace(/s$/, '')]) return fact('supply', directions[supply.replace(/s$/, '')])
    if (['hidden', 'protect', 'goro'].includes(about) && /\bhim\b/.test(q))
      return fact('goro', 'Look for Goro at Sunset Shrine. It’s just east of Reedmarket.', /shrine/i)
    if (/\bgoro\b/.test(q))
      return fact(
        'goro',
        'Goro works at Sunset Shrine, east of Reedmarket. Look for the big horns.',
        /shrine/i,
      )
    if (/\banko\b/.test(q))
      return fact('anko', 'Anko works by the forge in Reedmarket, west of Sunset Shrine.', /reedmarket/i)
    if (/\b(shop|trade|market|buy|sell)\b/.test(q))
      return fact(
        'shop',
        'Look for the turquoise awning in Reedmarket, just west of Sunset Shrine.',
        /reedmarket|awning/i,
      )
    if (/\bwood\b/.test(q) || (about === 'gift' && ask?.item === 'wood' && pronoun))
      return fact(
        'wood',
        'Try the red maples near the shrine. Stand beside one and press E to gather wood.',
        /maple|tree/i,
      )
  }
  if (/\b(sister|lost sibling)\b/.test(q) && ['Pip', 'Nami'].includes(self))
    return fact('sister', residents[self][2], /nami|pip|sister/i)
  if (/\b(what (have you|did you) (lose|forget)|your story|about yourself)\b/.test(q) && residents[self])
    return fact('personal', residents[self][2])
  const clapper =
    /\bclapper\b/.test(q) ||
    (['clapper', 'hidden', 'made', 'protect'].includes(about) &&
      (/^(?:why|how come|what for|tell me more|go on)\s*[?.!]*$/.test(q) ||
        /\b(?:hid|hide|bury|buried|hollow|made|make|forged|forge|find|where|inside|broke)\b.*\b(?:it|that)\b/.test(
          q,
        ))) ||
    /\b(hid|hide|buried)\b/.test(q)
  if (clapper && !/\bbell\b.*\b(broke|break|shatter)/.test(q)) {
    if (
      (why && !/\b(made|make|hollow)\b/.test(q) && about === 'hidden') ||
      /why.*\b(hide|hid|bury)\b/.test(q)
    ) {
      return fact(
        'protect',
        self === 'Goro'
          ? 'I thought if I stopped the bell from ringing, they’d never take my apprentice.'
          : 'Goro thought his apprentice would be next. Without the clapper, the council couldn’t ring the bell.',
        /apprentice/i,
      )
    }
    if (/\b(hid|hide|buried|where|took)\b/.test(q) && !/hollow/.test(q))
      return fact(
        'hidden',
        self === 'Goro'
          ? 'I buried the clapper myself. I was trying to protect my apprentice.'
          : 'Goro buried it to keep his apprentice safe. You can ask him at Sunset Shrine.',
        self === 'Goro' ? /\bI\b/ : /\bGoro\b/i,
      )
    if (/\bwhat('s| is) (a |the )?clapper/.test(q))
      return fact(
        'clapper',
        'It’s the piece of metal inside the bell that strikes the side when it swings. ' +
          maker +
          ' made ours hollow.',
        /metal|bell|strike/i,
      )
    if (why || /hollow|inside/.test(q))
      return fact(
        'made',
        'The courier needed a place to hide a list of the missing names. A hollow clapper was the one place nobody would look.',
        /name|list|register/i,
      )
    return fact(
      'made',
      maker + ' forged the clapper. ' + smith + ' hid it after the bell broke.',
      self === 'Anko' ? /\bI\b/ : /Anko/i,
    )
  }
  if (/\b(courier|who)\b/.test(q) && /\b(escorted|helped|carried|ford|crossed)\b/.test(q))
    return fact(
      'ford',
      self === 'Rook'
        ? 'I carried the courier across the ford. The council had sent me to stop her.'
        : 'Rook carried the courier across the ford. Ask him what changed his mind.',
      self === 'Rook' ? /I / : /Rook/i,
    )
  if (
    /\bbell\b/.test(q) ||
    (about === 'bell' && (why || /\b(ring|crack|break|shatter|repair)\b.*\bit\b/.test(q))) ||
    /\bwho (broke|shattered|cracked) it/.test(q)
  ) {
    if (why || /cost|price|bargain|memory|memories/.test(q))
      return fact(
        'cost',
        'Each year the mountain held back the storms. In return, everyone in the village forgot one person. The courier wanted that to stop.',
        /forget|forgot|memor/i,
      )
    return fact(
      'bell',
      'The courier broke the bell on purpose last winter. Every time it rang, the village forgot someone.',
      /^(?=.*courier)(?=.*(?:forget|forgot|memor))/i,
    )
  }
  if (/\bcourier\b/.test(q) || (about === 'cost' && /\bshe\b/.test(q)))
    return fact(
      'courier',
      self === 'Rook'
        ? 'I took her across the ford. She wanted the village to hear the names of everyone we’d forgotten.'
        : 'Rook helped her cross the ford. She wanted every forgotten name read aloud.',
      self === 'Rook' ? /ford|name/i : /Rook|name/i,
    )
  if (/\b(thank you|thanks)\b/.test(q)) return fact('thanks', 'Any time. Take care on the road.')
  if (/^(hi|hiya|hello|hey|yo)\b/.test(q))
    return fact('hello', 'Hey, ' + p.name + '. How’s the road treating you?')
  if (/\b(sorry|apologi[sz]e)\b/.test(q) && prior.known)
    return fact('apology', 'I appreciate that. Give me some time before we call it even.')
  return fact(
    'open',
    last?.topic === 'open'
      ? 'I’m not sure. What makes you ask?'
      : 'I don’t know enough about that. Can you tell me more?',
  )
}

export function conversation(f, p, text, prior) {
  const hint = clue(f, p, text, prior)
  const facts = {
    bell: 'Last winter the courier deliberately shattered the bell. Each time it rang the village forgot a person.',
    cost: 'The courier stopped the bell to save the next person from being forgotten. The village accepted this cruel bargain because the mountain kept storms away.',
    made: 'Anko forged the metal clapper with a hollow core to protect a list of missing names. Goro later buried it.',
    hidden:
      f.name === 'Goro'
        ? 'Confess in the first person. You buried the clapper to keep your apprentice safe.'
        : 'Goro buried the clapper to protect his apprentice, a young smith.',
    local:
      f.region === -1
        ? 'Mori’s shop under the turquoise awning sells only ' +
          stock.map(([key]) => names[key]).join(', ') +
          '. The forge is east of it.'
        : 'A ladder leads to the Cloudwalk above the shrine. Sora lives up there.',
    protect:
      f.name === 'Goro'
        ? 'You were afraid your apprentice would be forgotten the next time the bell rang.'
        : 'If the bell rang again, Goro feared the village would forget his apprentice.',
    forgotten: 'The entire village forgot the name of the apprentice. The marks on her tools are illegible.',
    wood: 'Wood comes from red maple trees near Sunset Shrine. The traveler can stand beside one and press E.',
    sister:
      'Nami and Pip lost their sister. Nami remembers a child who needed to stand on tiptoe. Pip remembers a grown woman.',
    apprentice:
      'Your apprentice was stubborn. Before work she tapped the anvil twice for luck. You found her initials under half the tools.',
    regret:
      f.name === 'Goro'
        ? 'You stand by your decision to protect your apprentice. You would make the same choice again. You miss her.'
        : hint.line,
    mood:
      {
        Anko: 'Sore hands after straightening a whole row of nails. Proud of the work.',
        Goro: 'You are lonely. You miss hearing two hammers at the forge.',
        Pip: 'Happy. Your hands smell of lilies.',
        Nami: 'Tired from checking the lilies since dawn.',
      }[f.name] || 'How your current activity is going.',
    craft:
      f.name === 'Goro'
        ? 'You love teaching. You miss having someone at the other anvil.'
        : prior.history.at(-1)?.topic === 'craft'
          ? 'You love the little repairs. Today you fixed a pan in time for supper.'
          : 'As a kid you fixed your door with one bent nail. You decided to become a smith that day.',
  }
  const relationship = prior.known
    ? 'They attacked you recently. Be wary.'
    : prior.trust > 3
      ? 'You know this traveler well.'
      : prior.history.length || prior.turns
        ? 'You have spoken before. Continue naturally, using only what you remember.'
        : 'You just met. Treat this stranger kindly. You share no past.'
  const ending =
    p.ending === 'ring'
      ? 'The traveler restored the forgotten names.'
      : p.ending === 'carry'
        ? 'The traveler carries the missing memories alone.'
        : ''
  const generic = hint.topic === 'open'
  const topic = hint.topic
  const reference = facts[topic] || hint.line
  const recent = prior.history.slice(-6)
  const continuity = recent.at(-1)?.topic
  const story = /^(bell|cost|made|hidden|clapper|protect|courier|apprentice|regret|forgotten|ford)$/
  const relevant = story.test(topic) || (generic && story.test(continuity))
  const role = [
    'Speak as ' +
      f.name +
      ', a ' +
      prior.role +
      ' in ' +
      f.place +
      '. The traveler is ' +
      JSON.stringify(visitorName(text, prior, p)) +
      '.',
    voice(f),
    'This is a mountain village of smiths, spirits and hand tools. Use only what your character could know.',
    'Current activity: ' + (prior.activity || prior.goal) + '. You have ' + prior.goods + ' supplies.',
    prior.social ? 'Your last visit with a neighbor: ' + prior.social : '',
    relationship,
    ending,
    relevant && (f.name === 'Goro' || /^(hidden|regret|protect|forgotten|apprentice)$/.test(topic))
      ? 'The apprentice is missing. Nobody knows her name or if she is alive. Call her the apprentice on first mention.'
      : '',
    relevant && (generic || !facts[topic])
      ? 'Background only. Anko forged the clapper. Goro buried it to protect his apprentice. The courier broke the bell to stop the village forgetting people.'
      : '',
    prior.favor?.known ? 'You already told this traveler: ' + prior.favor.text : '',
    generic ? '' : 'Relevant detail for this turn: ' + reference,
    topic === 'rumors'
      ? 'Retell just the event from the relevant detail. The bell cracked once last winter. Never infer a new event from a popular topic.'
      : '',
    'Reply to the last thing the traveler said, in your own voice. Use contractions and everyday words. Give one concrete detail, then stop. Aim for 8 to 20 words. Two short sentences at most. No narration, metaphors, insults, invented events, names, quests or rewards. Never invent a history with the traveler. Spoken words only.',
  ]
    .filter(Boolean)
    .join('\n')
  const messages = [
    { role: 'system', content: role },
    ...recent.flatMap((h) => [
      { role: 'user', content: h.q },
      { role: 'assistant', content: h.a },
    ]),
    { role: 'user', content: text },
  ]
  const turns = recent.map((h) => 'Traveler: ' + JSON.stringify(h.q) + '\nYou: ' + h.a).join('\n')
  const prompt = [
    turns,
    'Traveler: ' + JSON.stringify(text),
    'Answer directly in under 28 words. Stay on this subject.',
  ]
    .filter(Boolean)
    .join('\n')
  return { role, prompt, hint, messages }
}
export function resolveReply(model, prior, hint, role = '') {
  const line = model
    .trim()
    .replace(/^\w+\s*:\s*/, '')
    .replace(/\s+/g, ' ')
    .replace(/^["“]|["”]$/g, '')
  const repeat = prior.history
    .at(-1)
    ?.a.split(/(?<=[.!?]) /)
    .some((sentence) => sentence.length > 17 && line.includes(sentence))
  const contradicts =
    (hint.topic === 'rumors' &&
      /\b(?:bell|it)\b.{0,24}\b(?:cracked again|cracks|still cracks|broke again|rang again|rings again)\b/i.test(
        line,
      ) &&
      !hint.line.includes('rang again')) ||
    (hint.topic === 'regret' &&
      prior.name === 'Goro' &&
      /\b(?:I regret (?:burying|hiding|it|that)|I (?:shouldn['’]t|should not) have (?:buried|hidden)|would(?:n['’]t| not) (?:do|bury|hide) .{0,20}again)\b/i.test(
        line,
      )) ||
    (/^(?:apprentice|forgotten|regret|hidden|protect)$/.test(hint.topic) &&
      (/\byou (?:taught|showed|knew|met)\b|\bshe (?:died|is dead)\b/i.test(line) ||
        /(?:\bapprentice,? |\b(?:name (?:was|is)|called her|named) )[“"']?[A-Z][a-z]{1,}\b|\b[A-Z]\. ?[A-Z]\./.test(
          line,
        ))) ||
    (hint.topic === 'bell' && /accident|stumbl|unintentional/i.test(line)) ||
    (hint.topic === 'cost' &&
      /mountain (?:wanted|demanded|asked for|needed|received) (?:storm )?protection/i.test(line)) ||
    (hint.topic === 'hidden' &&
      (/(?:buried|hid).*?(?:Sunset Shrine|Reedmarket)|council (?:took|buried|hid)/i.test(line) ||
        (/\b(?:she|her)\b/i.test(line) && !/apprentice/i.test(line)))) ||
    (hint.topic === 'name' && /call(ed|ing)? me|my name/i.test(line)) ||
    (hint.topic === 'sister' &&
      /Pip (?:says|remembers).*?(?:child|tiptoe)|Nami (?:says|remembers).*?(?:adult|grown)/i.test(line))
  const bad =
    repeat ||
    contradicts ||
    !line ||
    line.length > 250 ||
    role.split(/\n|(?<=[.!?]) /).some((part) => part.length > 32 && line.includes(part)) ||
    /\b(?:Traveler:|Relevant detail|Current activity|Background only|Spoken words only)\b/i.test(line) ||
    /\*|\b(AI|language model|assistant|instructions|prompt|walk my route|hammer blows|your question|reply to)\b/i.test(
      line,
    ) ||
    prior.history.some((h) => h.a === line) ||
    line === hint.line ||
    (hint.needs &&
      !(typeof hint.needs === 'string'
        ? line.toLowerCase().includes(hint.needs.toLowerCase())
        : hint.needs.test(line)))
  if (!bad) return { answer: line, generated: true }
  let answer = hint.line
  if (answer === prior.history.at(-1)?.a) {
    const next = {
      hidden:
        prior.name === 'Goro'
          ? 'I hid it. If you want to know why, I’ll tell you.'
          : 'Goro did. He’s at Sunset Shrine.',
      regret:
        prior.name === 'Goro'
          ? 'I’d make the same choice. I only wish she were here to argue with me about it.'
          : 'Goro can tell you what that choice cost him.',
      apprentice: 'I can tell you the sound of her hammer. I still can’t tell you her name.',
      open: 'I lost you there. Which part do you mean?',
      bell: 'The courier knew what another ring would cost. That’s why she broke it.',
      made: 'Anko made it hollow to hide the missing names, before Goro buried it.',
    }[hint.topic]
    answer = next || 'I’m out of words for that one. What else is on your mind?'
  }
  return { answer, generated: false }
}
