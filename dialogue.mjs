import { names, peoples, quests } from './public/world.js'

const residents = {
  Anko: [
    'Mind the sparks. I’m Anko. What brings you to the forge?',
    'You are the practical smith in Reedmarket. You made the hollow clapper for the courier. Goro hid it. You hate what you helped the council build.',
    'I made the clapper for that bell. If I’d known what a single ring cost us, I’d have melted it down.',
  ],
  Goro: [
    'Hold on, let me set this down. You need a smith?',
    'You are a quiet smith at Sunset Shrine. You hid the clapper to protect your missing apprentice. Anko forged it. You still tend the forge for your apprentice.',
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
  return residents[f.name]?.[1] || f.persona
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
  const nickname = text.match(/\b(?:my name is|call me)\s+([\p{L}\p{N}_-]+)/iu)?.[1]
  if (nickname && !q.startsWith('what')) return fact('name', 'Good to meet you, ' + nickname + '.', nickname)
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
    /\b(what('s| is) my name|who am i|remember my name|what did i (say my name was|tell you to call me))\b/.test(
      q,
    )
  ) {
    const name =
      prior.history
        .map((h) => h.q.match(/\b(?:my name is|call me)\s+([\p{L}\p{N}_-]+)/iu)?.[1])
        .filter(Boolean)
        .at(-1) || p.name
    return fact('name', 'You’re ' + name + '. I remember.', name)
  }
  if (/\b(who are you|your name|introduce yourself|what do you do)\b/.test(q))
    return fact('identity', 'I’m ' + self + ', a ' + prior.role + ' here in ' + f.place + '.', self)
  if (/\b(what are you doing|what are you up to|how are you|what's up|how's it going)\b/.test(q))
    return fact('day', duties[f.life.goal])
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
    /\b(how can i help|what (do you|would you) (need|want)|bring you|need any(thing| help))\b/.test(q) &&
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
    (['clapper', 'hidden', 'made', 'protect'].includes(about) && (pronoun || why)) ||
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
    (about === 'bell' && (pronoun || why)) ||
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
    hidden: 'Goro buried the clapper so the council could no longer ring the bell.',
    protect: 'Goro feared his apprentice was next in line to be forgotten. He was desperate to protect her.',
    wood: 'Wood comes from red maple trees near Sunset Shrine. The traveler can stand beside one and press E.',
    sister:
      'Nami and Pip lost their sister. Nami remembers a child who needed to stand on tiptoe. Pip remembers a grown woman.',
    apprentice:
      'Your apprentice went missing. You found her initials on the tools in your forge and could no longer remember her name.',
  }
  const relationship = prior.known
    ? 'They attacked you recently. Be wary.'
    : prior.trust > 3
      ? 'You know this traveler well.'
      : 'You just met or barely know each other.'
  const ending =
    p.ending === 'ring'
      ? 'The traveler restored the forgotten names.'
      : p.ending === 'carry'
        ? 'The traveler carries the missing memories alone.'
        : ''
  const generic = hint.topic === 'open'
  const role = [
    'You are ' + f.name + ', the ' + prior.role + ' in ' + f.place + '. A traveler is speaking to you.',
    generic
      ? voice(f)
      : [
          'Gentle, a little stubborn.',
          'Friendly and chatty.',
          'Direct, down to earth.',
          'Polite, dry sense of humor.',
          'Formal, careful.',
          'Curious, a little impatient.',
        ][f.role],
    relationship,
    ending,
    'Answer their question naturally in one or two short, complete sentences. Stick closely to the provided facts. Do not invent events, locations, trades, rewards or motives. Use plain everyday English. Output just your spoken words.',
  ].join(' ')
  const turns = prior.history
    .slice(generic ? -4 : -1)
    .map((h) => 'Traveler: ' + h.q + '\nYou: ' + h.a)
    .join('\n')
  const fact =
    hint.topic === 'open'
      ? 'The traveler’s name is ' + p.name + '. Respond directly to their latest comment.'
      : 'Known facts: ' + (facts[hint.topic] || hint.line)
  const prompt = [
    generic || /^(why|how|where|what about)\b/i.test(text) ? turns : '',
    generic && prior.favor?.known ? 'You shared this story with them: ' + prior.favor.text : '',
    'Traveler: ' + JSON.stringify(text),
    fact,
    'You:',
  ]
    .filter(Boolean)
    .join('\n')
  return { role, prompt, hint }
}
export function resolveReply(model, prior, hint) {
  const line = model.trim().replace(/^\w+\s*:\s*/, '')
  const repeat = prior.history
    .at(-1)
    ?.a.split(/(?<=[.!?]) /)
    .some((sentence) => sentence.length > 17 && line.includes(sentence))
  const contradicts =
    (hint.topic === 'bell' && /accident|stumbl|unintentional/i.test(line)) ||
    (hint.topic === 'cost' &&
      /mountain (?:wanted|demanded|asked for|needed|received) (?:storm )?protection/i.test(line)) ||
    (hint.topic === 'hidden' && /(?:buried|hid).*?(?:Sunset Shrine|Reedmarket)/i.test(line)) ||
    (hint.topic === 'name' && /call(ed|ing)? me|my name/i.test(line)) ||
    (hint.topic === 'sister' &&
      /Pip (?:says|remembers).*?(?:child|tiptoe)|Nami (?:says|remembers).*?(?:adult|grown)/i.test(line))
  const bad =
    repeat ||
    contradicts ||
    !line ||
    line.length > 360 ||
    /\*|\b(AI|language model|assistant|instructions|prompt|walk my route|hammer blows|your question|reply to)\b/i.test(
      line,
    ) ||
    prior.history.some((h) => h.a === line) ||
    line === hint.line ||
    (hint.needs &&
      !(typeof hint.needs === 'string'
        ? line.toLowerCase().includes(hint.needs.toLowerCase())
        : hint.needs.test(line)))
  return { answer: bad ? hint.line : line, generated: !bad }
}
