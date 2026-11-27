import type { Analysis, Block, Book, Chapter, Template } from '../types';
import { draftNewChapter, uid } from './books';
import { DISPLAY_FONTS, STYLE_LIBRARY } from './styles';

// Simulated assistant. Each intent makes a real, visible change to the book and
// returns a short summary so the creator can see — and undo — what changed.

const SIMPLE: Array<[RegExp, string]> = [
  [/\binterpreting\b/gi, 'reading'],
  [/\binterpretation\b/gi, 'reading'],
  [/\btraditional\b/gi, 'usual'],
  [/\bimpression\b/gi, 'feeling'],
  [/\bspecific\b/gi, 'clear'],
  [/\bnaturally\b/gi, 'easily'],
  [/\bapproximately\b/gi, 'about'],
  [/\butilise|utilize\b/gi, 'use'],
  [/ — /g, '. '],
];

export function shorten(text: string) {
  const s = text.match(/[^.!?]+[.!?]+["”’]?|[^.!?]+$/g) ?? [text];
  if (s.length <= 1) {
    const words = text.split(' ');
    return words.length > 14 ? words.slice(0, Math.ceil(words.length * 0.65)).join(' ').replace(/[,;:]$/, '') + '.' : text;
  }
  return s.slice(0, Math.ceil(s.length / 2)).join('').trim();
}

export function simplify(text: string) {
  let t = text;
  for (const [re, rep] of SIMPLE) t = t.replace(re, rep);
  t = t.replace(/\. ([a-z])/g, (_m, c: string) => '. ' + c.toUpperCase());
  t = t.replace(/, which /g, '. This ').replace(/, because /g, '. That’s because ');
  return t;
}

// "Another version": a different take that keeps the meaning, steps and quotes.
const ALT_OPEN: Record<string, string[]> = {
  'Before you start': [
    'Tarot looks complicated from the outside. It isn’t. In seven short mornings you’ll go from never having shuffled a deck to reading three cards as one story — with nothing more than a deck, a notebook and ten quiet minutes.',
    'Think of this week as a small ritual, not a course. One card a day, ten minutes, no memorising. By the end you’ll have read your first spread on your own.',
  ],
  'Day 1 — The Fool': [
    'Every deck starts with someone about to step off a cliff, smiling. That’s the Fool, card zero — and it’s you, today, starting something new without knowing how it ends.',
    'Card zero is the Fool: a traveller with a small bag, a dog and no plan. It’s the card of beginnings, so it’s where your week begins too.',
  ],
  'Day 2 — The Magician': [
    'On the Magician’s table: a cup, a sword, a wand and a coin. Those four objects are the four suits — and they’re a reminder that you can start with what you already have.',
    'The Magician never waits for better tools. Everything he needs is already on his table, and today you’ll meet those four tools as the four suits of the deck.',
  ],
  'Day 3 — The High Priestess': [
    'The High Priestess keeps her scroll half-hidden. She knows something, and she isn’t in a hurry to explain it. Today you’ll practise the same patience.',
    'This is the quiet card. Before you look anything up today, give your card five minutes and listen to what it says to you first.',
  ],
};

const REPHRASE: Array<[RegExp, string]> = [
  [/\bYou don't need to\b/g, 'There’s no need to'],
  [/\bYou don’t need to\b/g, 'There’s no need to'],
  [/\bMost beginners\b/g, 'Many people starting out'],
  [/\bThat's it\./g, 'And that’s all it takes.'],
  [/\bThat’s it\./g, 'And that’s all it takes.'],
  [/\bToday, do the opposite\b/g, 'Today, try the opposite'],
  [/\bLook at\b/g, 'Take a look at'],
  [/\bWrite\b/g, 'Jot down'],
  [/\bAsk:/g, 'Then ask yourself:'],
  [/\bfor one full minute\b/g, 'for one slow minute'],
  [/\bBefore you\b/g, 'Ahead of the moment you'],
  [/\bKeep it\b/g, 'Keep this'],
  [/\bworks well\b/g, 'is perfect'],
  [/\bIf you want more\b/g, 'If you’d like to go further'],
  [/\bThe best way\b/g, 'The easiest way'],
  [/\bsimple\b/g, 'easy'],
];

export function anotherVersion(text: string, strict = false) {
  let t = text;
  for (const [re, rep] of REPHRASE) t = t.replace(re, rep);
  if (t === text) {
    // Swap the first two sentences so the idea leads with its point.
    const s = text.match(/[^.!?]+[.!?]+["”’]?/g);
    if (s && s.length >= 2) t = [s[1].trim(), s[0].trim(), ...s.slice(2).map((x) => x.trim())].join(' ');
    else if (!strict) t = 'Put simply: ' + text.charAt(0).toLowerCase() + text.slice(1);
  }
  return t;
}

function rewriteChapter(c: Chapter): Chapter {
  const alts = ALT_OPEN[c.title];
  const curFirst = (c.blocks.find((b) => b.type === 'p') as { text: string } | undefined)?.text;
  const round = alts && curFirst === alts[0] ? 1 : 0;
  let first = true;
  const blocks = c.blocks.map((b) => {
    if (b.type === 'p') {
      if (first && alts) {
        first = false;
        return { ...b, text: alts[round % alts.length] };
      }
      first = false;
      return { ...b, text: anotherVersion(b.text) };
    }
    if (b.type === 'tip') return { ...b, text: anotherVersion(b.text, true) };
    return b;
  });
  return { ...c, blocks };
}

const WARM = ['Take your time with this. ', 'Be gentle with yourself here. ', 'There’s no wrong way to do this. ', 'You’re doing great. '];
export function warmer(text: string, i = 0) {
  if (WARM.some((w) => text.startsWith(w))) return text;
  return WARM[i % WARM.length] + text.charAt(0).toLowerCase() + text.slice(1);
}

function mapText(blocks: Block[], fn: (t: string, i: number) => string): Block[] {
  let i = 0;
  return blocks.map((b) => {
    if (b.type === 'p' || b.type === 'tip') return { ...b, text: fn(b.text, i++) };
    if (b.type === 'list' || b.type === 'steps') return { ...b, items: b.items.map((it) => fn(it, i++)) };
    return b;
  });
}

export type AssistantResult =
  | { kind: 'change'; book: Book; reply: string; summary: string[]; focus?: number; goto?: 'cover'; next?: string[] }
  | { kind: 'clarify'; reply: string; chips: string[] }
  | { kind: 'navigate'; reply: string; goto: 'cover' | 'export' };

const TEMPLATE_NAMES: Record<Template, string> = { pen: 'Pen (ink and lime)', riso: 'Riso (soft aqua)', kraft: 'Kraft (warm brown)' };

export function runAssistant(raw: string, book: Book, current: number, a: Analysis): AssistantResult {
  const q = raw.toLowerCase().trim();
  const ch = book.chapters[current];
  const all = /\b(every|each|all|whole|entire)\b/.test(q);
  const targetIdx = all ? book.chapters.map((_, i) => i) : [current];
  const scope = all ? 'every chapter' : `“${ch?.title ?? 'this chapter'}”`;

  const apply = (fn: (c: Chapter, i: number) => Chapter) => ({
    ...book,
    chapters: book.chapters.map((c, i) => (targetIdx.includes(i) ? fn(c, i) : c)),
  });

  if (!q) return { kind: 'clarify', reply: 'What should change?', chips: ['Make it shorter', 'Simpler words', 'Add a journal prompt'] };

  // Title change: “change the title to X” / “rename the book X”
  const t = raw.match(/(?:title|rename(?: the book)?)\s*(?:to|:)?\s*["“']?([^"”']{3,60})["”']?$/i);
  if (t && /title|rename/.test(q)) {
    return { kind: 'change', book: { ...book, title: t[1].trim() }, reply: 'Title updated.', summary: [`“${t[1].trim()}”`, 'Cover and contents updated'], next: ['Open the cover'] };
  }
  if (/\b(another|other|different|new) (version|take|draft)|\b(rewrite|redo|regenerate|try again|reword|rephrase)\b|\botra versi[oó]n\b/.test(q)) {
    return {
      kind: 'change',
      book: apply((c) => rewriteChapter(c)),
      reply: `Another version of ${scope}.`,
      summary: ['New opening', 'Reworded paragraphs', 'Kept steps and quotes'],
      next: ['Another version', 'Warmer', 'Shorter'],
      focus: current,
    };
  }
  if (/\b(shorter|shorten|too long|concise|trim|cut)\b/.test(q)) {
    const before = book.chapters.filter((_, i) => targetIdx.includes(i)).reduce((n, c) => n + c.blocks.length, 0);
    return {
      kind: 'change',
      book: apply((c) => ({ ...c, blocks: mapText(c.blocks, shorten) })),
      reply: `Shortened ${scope}.`,
      summary: [`${before} blocks tightened`, 'Kept steps and quotes'],
      next: ['Even shorter', 'Another version'],
      focus: current,
    };
  }
  if (/\b(simpler|simple|easier|plain|beginner|clear)\b/.test(q)) {
    return {
      kind: 'change',
      book: apply((c) => ({ ...c, blocks: mapText(c.blocks, simplify) })),
      reply: `Simpler wording in ${scope}.`,
      summary: ['Shorter sentences', 'Everyday words'],
      next: ['Warmer', 'Shorter'],
      focus: current,
    };
  }
  if (/\b(warm|warmer|friendly|personal|kind|softer)\b/.test(q)) {
    return {
      kind: 'change',
      book: apply((c) => ({ ...c, blocks: c.blocks.map((b, i) => (b.type === 'p' && i === c.blocks.findIndex((x) => x.type === 'p') ? { ...b, text: warmer(b.text, i) } : b)) })),
      reply: `Warmer opening for ${scope}.`,
      summary: ['First paragraph rewritten'],
      next: ['Another version', 'Add a journal prompt'],
      focus: current,
    };
  }
  if (/\b(journal|exercise|practice|prompt|reflection|worksheet)\b/.test(q) || /add one to each/.test(q)) {
    return {
      kind: 'change',
      book: apply((c) => (c.blocks.some((b) => b.type === 'journal') ? c : { ...c, blocks: [...c.blocks, { id: uid('b'), type: 'journal', text: 'Your turn · what did you notice today?', lines: 4 }] })),
      reply: `Journal space added to ${scope}.`,
      summary: [all ? `${book.chapters.length} chapters` : '1 chapter'],
      next: all ? ['Open with a big quote'] : ['Add one to each chapter'],
      focus: current,
    };
  }
  if (/\b(quote|pull ?quote)\b/.test(q)) {
    return {
      kind: 'change',
      book: apply((c) => ({ ...c, layout: 'quote' })),
      reply: `${all ? 'Every chapter opens' : 'This chapter opens'} with its quote.`,
      summary: ['Layout → Quote-led'],
      next: ['More space on the page', 'Change the colours'],
      focus: current,
    };
  }
  if (/\b(airy|space|breathe|less dense|bigger text|larger)\b/.test(q)) {
    return { kind: 'change', book: apply((c) => ({ ...c, layout: 'airy' })), reply: 'More space on the page.', summary: ['Layout → Airy'], focus: current, next: ['Open with a big quote'] };
  }
  if (/\b(colou?rs?|palette|template|look|style|design|aqua|blue|green|brown|kraft|lime)\b/.test(q)) {
    const lib = STYLE_LIBRARY.filter((x) => !book.style || x.palette.name !== book.style.palette.name);
    const next = lib[(book.chapters.length + (book.style?.name.length ?? 0)) % lib.length];
    return { kind: 'change', book: { ...book, style: next }, reply: `Switched to ${next.name}: ${next.palette.name.toLowerCase()} colours, ${DISPLAY_FONTS[next.display].name} titles.`, summary: ['Every page and the cover updated'], next: ['Try another colour', 'Open the cover'] };
  }
  const add = raw.match(/(?:add|new|write)\s+(?:a\s+)?chapter\s+(?:about|on|for|called)?\s*["“']?([^"”']{3,60})["”']?/i);
  if (add) {
    const c = draftNewChapter(add[1].trim().replace(/^./, (m) => m.toUpperCase()), a);
    const chapters = [...book.chapters];
    chapters.splice(current + 1, 0, c);
    return { kind: 'change', book: { ...book, chapters }, reply: `Added “${c.title}”.`, summary: ['Marked New for review'], next: ['Another version', 'Shorter'], focus: current + 1 };
  }
  if (/\b(cover)\b/.test(q)) return { kind: 'navigate', reply: 'Opening the cover.', goto: 'cover' };
  if (/\b(export|download|pdf|epub|finish|done|publish|share)\b/.test(q)) return { kind: 'navigate', reply: 'Opening the preview.', goto: 'export' };

  return {
    kind: 'clarify',
    reply: 'Not sure what to change. Try one of these:',
    chips: ['Another version of this chapter', 'Make this chapter shorter', 'Simpler words in every chapter', 'Change the colours'],
  };
}
