import type { Analysis, Block, Brief, Chapter, Involvement, PlanItem, SourceTag, ThemeKey } from '../types';
import { L10N, type Digest } from './digest';

let n = 0;
export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${(n++).toString(36)}`;

const P = (text: string): Block => ({ id: uid('b'), type: 'p', text });
const H = (text: string): Block => ({ id: uid('b'), type: 'h3', text });
const Q = (text: string): Block => ({ id: uid('b'), type: 'quote', text });
const L = (items: string[]): Block => ({ id: uid('b'), type: 'list', items });
const S = (items: string[]): Block => ({ id: uid('b'), type: 'steps', items });
const T = (text: string): Block => ({ id: uid('b'), type: 'tip', text });
const J = (text: string, lines = 6): Block => ({ id: uid('b'), type: 'journal', text, lines });

/* ------------------------------------------------------------------ */
/* Titles                                                              */
/* ------------------------------------------------------------------ */

function titleCase(s: string) {
  return s.replace(/\w\S*/g, (w, i) => (i > 0 && /^(a|an|the|of|and|or|for|to|in|on|with)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1)));
}

export function titleOptions(a: Analysis, round = 0): Array<{ title: string; why: string }> {
  if (a.scenario === 'tarot') {
    const sets = [
      [
        { title: 'Your First Week with Tarot', why: 'Clear promise and time frame' },
        { title: 'Seven Cards, Seven Mornings', why: 'Feels like a ritual' },
        { title: 'Tarot Without Fear', why: 'Speaks to beginners’ worries' },
      ],
      [
        { title: 'One Card a Day', why: 'Short and memorable' },
        { title: 'Shuffle, Look, Listen', why: 'The method in three verbs' },
        { title: 'The Gentle Tarot Guide', why: 'Warm, and clear about who it’s for' },
      ],
    ];
    return sets[round % sets.length];
  }
  const t = titleCase((a.topic ?? 'Something New').replace(/…$/, ''));
  const sets = [
    [
      { title: `Your First Week of ${t}`, why: 'Clear promise and time frame' },
      { title: `${t}, One Step at a Time`, why: 'Calm, low pressure' },
      { title: `The Little Book of ${t}`, why: 'Feels like a gift' },
    ],
    [
      { title: `${t} Made Simple`, why: 'Says what readers get' },
      { title: `Start Here: ${t}`, why: 'A friendly way in' },
      { title: `${t} for Real Life`, why: 'Practical, not theoretical' },
    ],
  ];
  return sets[round % sets.length];
}

export function subtitleFor(a: Analysis) {
  if (a.scenario === 'tarot') return 'One card a day for total beginners';
  const who = a.audience ? a.audience.toLowerCase() : 'beginners';
  return `A short, practical guide for ${who}`;
}

/* ------------------------------------------------------------------ */
/* Plan (outline)                                                      */
/* ------------------------------------------------------------------ */

const TAROT_PLAN: Array<[string, string]> = [
  ['Before you start', 'What you need to begin — a deck, a notebook, ten quiet minutes — and how to set one intention for the week.'],
  ['Day 1 — The Fool', 'Your first card: how to read any card in three looks, starting with the card of beginnings.'],
  ['Day 2 — The Magician', 'Meet the four suits — cups, swords, wands and pentacles — and the part of life each one speaks to.'],
  ['Day 3 — The High Priestess', 'A five-minute ritual to trust your first impression before you look up any meaning.'],
  ['Days 4–6 — Read the story', 'Three mornings, three cards: reading each one as a scene, then all three as one short story.'],
  ['Day 7 — Your first spread', 'Putting the week together in a three-card spread — past, present, next step — with an example reading.'],
  ['Keep going', 'A 30-day journal page to print, and simple ways to keep practising after the first week.'],
];

function genericPlan(topic: string): Array<[string, string]> {
  const t = topic.toLowerCase();
  return [
    ['Before you start', `What you need to begin with ${t}, and how to set one small goal for the week.`],
    [`What ${t} really is`, `The core idea behind ${t}, explained in plain words and without jargon.`],
    ['Your first try', `A small, low-pressure first step so you can try ${t} today.`],
    ['Three habits that help', `Three simple habits that make ${t} easier to keep up every day.`],
    ['Common mistakes', `The mistakes most beginners make with ${t}, and how to avoid them.`],
    ['A simple 7-day plan', 'One small action a day for a week, all on a single page you can print.'],
    ['Keep going', 'A journal page to track your progress, and where to go from here.'],
  ];
}

const stripDay = (t: string) => t.replace(/^Days? [\d–-]+ — /, '');
const tarotBody = (title: string) => TAROT_BODY[title] ?? Object.entries(TAROT_BODY).find(([k]) => stripDay(k) === title)?.[1];

const short = (t: string, n = 70) => (t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t);

/** Plan built from the creator's own file: their sections, framed by an intro and an ending. */
function planFromDigest(d: Digest, inv: Involvement, length: 'quick' | 'short' | 'deep'): PlanItem[] {
  const es = d.lang === 'es';
  let secs = d.sections.map((x, i) => ({ id: uid('c'), title: x.title, summary: short(x.key[0] ?? x.paragraphs[0] ?? '', 130), section: i }));
  if (length === 'quick') secs = secs.slice(0, 4);
  if (inv === 'intact') return secs;
  const intro = { id: uid('c'), title: es ? 'Antes de empezar' : 'Before you start', summary: es ? 'Qué vas a encontrar en cada capítulo y cómo usar esta guía paso a paso.' : 'What you’ll find in each chapter, and how to use this guide step by step.' };
  const end = { id: uid('c'), title: es ? 'Seguí practicando' : 'Keep going', summary: es ? 'Una página de diario para seguir practicando y tus próximos pasos.' : 'A journal page to keep practising, and where to go from here.' };
  const extra = inv === 'develop' && length !== 'quick' ? [{ id: uid('c'), title: es ? 'Una práctica de 7 días' : 'A 7-day practice', summary: es ? 'Una acción pequeña por día, armada con lo que viste en los capítulos anteriores.' : 'One small action a day, built from what you learned in the chapters before.' }] : [];
  return [intro, ...secs, ...extra, end];
}

export function makePlan(a: Analysis, length: 'quick' | 'short' | 'deep' = 'short', brief?: Brief): PlanItem[] {
  const d = brief?.file?.digest;
  if (d && d.sections.length) return planFromDigest(d, brief!.involvement, length);
  let rows = a.scenario === 'tarot' ? TAROT_PLAN : genericPlan(a.topic ?? 'your topic');
  // A quick read keeps the first steps and the ending.
  if (length === 'quick') rows = [...rows.slice(0, 3), ...rows.slice(-2)].map(([t, s]) => [stripDay(t), s] as [string, string]);
  return rows.map(([title, summary]) => ({ id: uid('c'), title, summary }));
}

/* ------------------------------------------------------------------ */
/* Chapters                                                            */
/* ------------------------------------------------------------------ */

const TAROT_BODY: Record<string, () => Block[]> = {
  'Before you start': () => [
    P("You don't need to be psychic, spiritual or good at memorising to read tarot. You need a deck, ten quiet minutes and a little curiosity. This guide gives you one card a day for a week, so by Sunday you'll read a simple three-card spread on your own."),
    H('What you need'),
    L([
      'Any 78-card deck. Decks in the Rider–Waite–Smith style are the easiest to learn with, because every card shows a scene.',
      'A notebook, or the journal page at the end of this book.',
      'Ten minutes at the same time each day. Morning coffee works well.',
    ]),
    Q("Tarot is not about predicting. It's about paying attention."),
    H('Set one intention'),
    P("Before you shuffle for the first time, write one sentence: what would you like to understand better this week? Keep it about you, not about other people. You'll come back to it on Day 7."),
  ],
  'Day 1 — The Fool': () => [
    P("The Fool is card zero: someone stepping toward the edge of a cliff with a small bag and a dog at their heels. It's the card of fresh starts — which makes it the right first card for you."),
    H('Read it in three looks'),
    S([
      'Look at the picture for one full minute before you read anything about it.',
      'Name three things you notice: colours, objects, where the figure is looking.',
      'Ask: if this card were a moment in my week, which moment would it be?',
    ]),
    P("That's it. You've just read a card. The meanings in books help later, but your first impression is the part nobody else can give you."),
    T("Today's practice: take the Fool out of the deck, put it where you'll see it, and notice one moment today when you start something without knowing how it ends."),
  ],
  'Day 2 — The Magician': () => [
    P("The Magician stands at a table with a cup, a sword, a wand and a coin — the four suits of the deck. He doesn't wait for new tools. He uses what's in front of him."),
    Q('You already have everything you need to begin.'),
    H('Meet the four suits'),
    L(['Cups — feelings and relationships.', 'Swords — thoughts and decisions.', 'Wands — energy and projects.', 'Pentacles — money, body and home.']),
    T("Today's practice: shuffle, draw one card and only name its suit. Then ask which part of your life it points to today."),
  ],
  'Day 3 — The High Priestess': () => [
    P('The High Priestess sits between two pillars with a scroll half-hidden in her lap. She is the card of knowing something before you can explain it.'),
    P('Most beginners rush to look up a meaning. Today, do the opposite: sit with your card for five minutes before you open a book or an app.'),
    H('A five-minute listening ritual'),
    S([
      'Breathe out slowly three times.',
      'Draw one card and turn it face up.',
      'Write the first word that comes to you, even if it seems random.',
      'Only then read the usual meaning, and notice where the two meet.',
    ]),
    Q('The quiet answer usually comes first.'),
  ],
  'Days 4–6 — Read the story': () => [
    P('For three days, draw one card each morning and look at it as a scene in a story. Who is in it? What just happened? What happens next?'),
    H('Three questions for every card'),
    L(['What is happening in this picture?', 'How does the person in it feel?', 'What would happen if this scene continued?']),
    P("On Day 6, lay your three cards side by side and read them from left to right as one short story. It doesn't have to make sense yet — it has to be yours."),
  ],
  'Day 7 — Your first spread': () => [
    P('Today you put the week together in a classic three-card spread. Shuffle while you think about the intention you wrote before Day 1.'),
    S(['Card one, on the left: what brought you here.', 'Card two, in the middle: where you are now.', 'Card three, on the right: one next step worth taking.']),
    H('An example reading'),
    P('The Fool, the Three of Cups, the Page of Pentacles: you started something without a plan, the people around you made it joyful, and the next step is to study it properly. See? You can do this.'),
    Q('Read the cards as one sentence, not three answers.'),
  ],
  'Keep going': () => [
    P("You've finished your first week. The best way to keep learning is a little and often: one card, one line, every day."),
    J('Card of the day · first word · what happened later', 8),
    P("If you want more, share your Day 7 spread with the community. I read every one."),
  ],
};

function genericBody(title: string, topic: string, audience: string): Block[] {
  const t = topic.toLowerCase();
  const who = audience.toLowerCase();
  const key = title.toLowerCase();
  if (key.startsWith('before you start'))
    return [
      P(`You don't need to be an expert to get started with ${t}. This short guide is written for ${who}, and it moves one small step at a time.`),
      H('What you need'),
      L(['Twenty minutes a day for one week.', 'A notebook, or the journal page at the end of this book.', 'One clear reason why you want to try.']),
      Q('Start small. Small is how things last.'),
      H('Set one goal'),
      P("Write one sentence: what would you like to be able to do by the end of this week? Keep it small and specific. You'll come back to it in the last chapter."),
    ];
  if (key.startsWith('what '))
    return [
      P(`Before the how, the why. ${topic} sounds bigger than it is. At its heart it is a few simple ideas, repeated until they feel natural.`),
      H('The three ideas to remember'),
      S(['Begin with what you already have.', 'Do a little, often, instead of a lot, once.', 'Notice what changes, and write it down.']),
      P('Everything else in this book builds on these three ideas.'),
    ];
  if (key.startsWith('your first try'))
    return [
      P("Today you'll try it once, on purpose, with nothing at stake. The goal is not to do it well. The goal is to do it."),
      S(['Pick a quiet moment and set a timer for 15 minutes.', 'Follow the three ideas from the last chapter.', 'Stop when the timer ends, even if you want to continue.']),
      T("Today's practice: write down one thing that surprised you."),
    ];
  if (key.startsWith('three habits'))
    return [
      P('Most people stop because it starts to feel like homework. These three habits keep it light.'),
      L(['Same time, same place. Your brain likes a cue.', 'Make it visible. Leave your tools where you can see them.', 'Celebrate the small wins, out loud.']),
      Q('Make it easy to start and pleasant to repeat.'),
    ];
  if (key.startsWith('common mistakes'))
    return [
      P('Every beginner makes these. Knowing them early saves you weeks.'),
      L(['Trying to do everything on day one.', 'Comparing your first week to someone else’s fifth year.', 'Skipping a day and then skipping the week.']),
      P("If you miss a day, simply start again the next morning. Nothing is lost."),
    ];
  if (key.startsWith('a simple 7-day plan'))
    return [
      P('Here is the whole week on one page. Print it, or keep it open on your phone.'),
      S(['Day 1 — Set your goal.', 'Day 2 — Your first try.', 'Day 3 — Repeat it, a little better.', 'Day 4 — Add one habit.', 'Day 5 — Rest and notice.', 'Day 6 — Try it with a friend.', 'Day 7 — Look back at your goal.']),
    ];
  if (key.startsWith('keep going'))
    return [
      P("You made it through your first week. Keep it going with one small action and one line in your journal, every day."),
      J('Date · what I did · what I noticed', 8),
      P('Share how it went with the community — your story will help the next beginner.'),
    ];
  return [
    P(`This chapter covers ${title.toLowerCase()}, written for ${who}. Start with the main idea, then try it once.`),
    S(['Read the chapter once, slowly.', 'Try the idea for ten minutes.', 'Write down what you noticed.']),
  ];
}

const SOURCES: Record<Involvement, SourceTag[]> = {
  intact: ['Your words', 'Your words', 'Your words', 'Your words', 'To fill', 'Your words', 'Your words'],
  reorganize: ['From your notes', 'From your notes', 'Mixed', 'From your notes', 'New', 'From your notes', 'Mixed'],
  develop: ['Expanded', 'Expanded', 'Expanded', 'Expanded', 'New', 'Expanded', 'New'],
};

export function sourceForItem(item: PlanItem, i: number, brief: Brief): SourceTag {
  if (brief.file?.digest) {
    if (item.section === undefined) return brief.involvement === 'intact' ? 'To fill' : 'New';
    return { intact: 'Your words', reorganize: 'From your notes', develop: 'Expanded' }[brief.involvement] as SourceTag;
  }
  return sourceFor(i, brief);
}

export function sourceFor(i: number, brief: Brief): SourceTag {
  if (!brief.file) return 'AI draft';
  const arr = SOURCES[brief.involvement];
  return arr[i] ?? (brief.involvement === 'intact' ? 'To fill' : 'New');
}

function chapterFromDigest(item: PlanItem, d: Digest, inv: Involvement, a: Analysis): Block[] {
  const t = L10N[d.lang];
  const es = d.lang === 'es';
  if (item.section === undefined) {
    // Framing chapters we add around the creator's sections.
    if (a.scenario === 'tarot' && !es && TAROT_BODY[item.title]) return TAROT_BODY[item.title]();
    if (/before|antes/i.test(item.title))
      return [
        P(es ? `Esta guía reúne mis notas sobre ${(a.topic ?? 'este tema').toLowerCase()}, ordenadas para que puedas seguirlas paso a paso.` : `This guide gathers my notes on ${(a.topic ?? 'this topic').toLowerCase()}, put in order so you can follow them one step at a time.`),
        H(es ? 'Qué vas a encontrar' : 'What’s inside'),
        L(d.sections.slice(0, 6).map((x) => x.title)),
        ...(d.keySentences[0] ? [Q(short(d.keySentences[0], 160))] : []),
      ];
    if (/7|práctica|practice/i.test(item.title))
      return [P(es ? 'Una acción pequeña por día, tomada de los capítulos anteriores.' : 'One small action a day, taken from the chapters before.'), S(d.sections.slice(0, 7).map((x, k) => `${es ? 'Día' : 'Day'} ${k + 1} — ${x.title}`))];
    return [P(es ? 'Llegaste al final. La mejor forma de seguir es un poco cada día.' : 'You made it to the end. The best way to keep going is a little every day.'), J(t.reflect, 8)];
  }
  const sec = d.sections[item.section];
  if (!sec) return [P(item.summary)];
  if (inv === 'intact') return sec.paragraphs.map((p) => P(p));
  const [first, ...rest] = sec.paragraphs;
  // No sentence appears twice: the opener uses key[0], the pull quote another one,
  // and the summary list only exists for longer sections.
  const quote = sec.key.slice(1).find((k) => k.length < 170 && k !== item.summary);
  const blocks: Block[] = [P(first)];
  if (quote) blocks.push(Q(quote));
  rest.forEach((p) => blocks.push(P(p)));
  const listed = sec.key.filter((k) => k !== quote && !item.summary.startsWith(k.slice(0, 40)));
  if (sec.paragraphs.length >= 3 && listed.length >= 2) blocks.push(H(t.inShort), L(listed.slice(0, 3).map((k) => short(k, 140))));
  if (inv === 'develop') {
    blocks.push(T(es ? `${t.tryThis}: dedicale diez minutos hoy a “${sec.keyword}” y anotá una cosa que notes.` : `${t.tryThis}: spend ten minutes today on “${sec.keyword}” and write down one thing you notice.`));
    blocks.push(J(t.reflect, 4));
  }
  return blocks;
}

export function writeChapter(item: PlanItem, i: number, a: Analysis, brief: Brief): Chapter {
  const source = sourceForItem(item, i, brief);
  const d = brief.file?.digest;
  if (d && d.sections.length) {
    const blocks = source === 'To fill' ? [T('Your notes don’t cover this chapter, and you asked us to keep your text intact. Write it here, or ask the assistant to draft it.')] : chapterFromDigest(item, d, brief.involvement, a);
    return { id: item.id, title: item.title, summary: item.summary, source, layout: i % 3 === 2 && blocks.some((b) => b.type === 'quote') ? 'quote' : 'classic', blocks };
  }
  let blocks: Block[];
  if (source === 'To fill') {
    blocks = [T("Your notes don't cover this chapter, and you asked us to keep your text intact. Write it here, or ask the assistant to draft it.")];
  } else if (a.scenario === 'tarot' && tarotBody(item.title)) {
    blocks = tarotBody(item.title)!();
  } else {
    blocks = genericBody(item.title, a.topic ?? 'this topic', a.audience ?? 'beginners');
  }
  const ex = brief.answers.example?.trim();
  if (ex && i === 0 && source !== 'To fill') {
    blocks = [...blocks.slice(0, 1), Q(ex.replace(/^["“]|["”]$/g, '')), P('That’s my own ritual — use it, change it, make it yours.'), ...blocks.slice(1).filter((b) => b.type !== 'quote')];
  }
  if (brief.answers.length === 'deep' && source !== 'To fill' && i > 0) {
    blocks = [...blocks, T(a.scenario === 'tarot' ? 'Go deeper: draw a second card and ask how it changes the first one. Write both in your journal.' : 'Go deeper: repeat today’s step tomorrow and write down one thing that changed.')];
  }
  return { id: item.id, title: item.title, summary: item.summary, source, layout: i === 0 ? 'classic' : i % 3 === 2 ? 'quote' : 'classic', blocks };
}

/** Text used by the assistant when someone asks for a new chapter. */
export function draftNewChapter(title: string, a: Analysis): Chapter {
  const blocks =
    a.scenario === 'tarot'
      ? [
          P(`This chapter is about ${title.toLowerCase()}. Like the rest of the week, keep it to ten quiet minutes.`),
          S(['Shuffle and draw one card.', 'Look at it for one full minute.', 'Write one line about what you notice.']),
          Q('Little and often beats long and rare.'),
        ]
      : genericBody(title, a.topic ?? 'this topic', a.audience ?? 'beginners');
  return { id: uid('c'), title, summary: 'A new chapter drafted by the assistant. Read it once and make it yours.', source: 'New', layout: 'classic', blocks };
}

export function themeOf(a: Analysis): ThemeKey {
  return a.theme;
}

export const wordsIn = (blocks: Block[]) =>
  blocks.reduce((n, b) => n + ('text' in b ? b.text.split(/\s+/).length : 'items' in b ? b.items.join(' ').split(/\s+/).length : 0), 0);
