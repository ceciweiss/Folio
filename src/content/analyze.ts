import type { Analysis, Brief, ThemeKey } from '../types';

// Simulated "AI" brief reader. Deterministic on purpose: the prototype has no backend,
// so every inference is a readable rule the reviewer can follow.

const THEMES: Array<[ThemeKey, RegExp]> = [
  ['tarot', /\b(tarot|cards?|astrolog\w*|zodiac|moon|ritual\w*|akashic|spiritual\w*|oracle)\b/i],
  ['plants', /\b(plants?|houseplants?|garden\w*|botan\w*|succulents?|flowers?)\b/i],
  ['baking', /\b(bread|sourdough|bak\w*|cook\w*|recipes?|kitchen|meals?|food)\b/i],
  ['fitness', /\b(run\w*|yoga|pilates|fitness|workouts?|training|strength|stretch\w*)\b/i],
  ['money', /\b(money|budget\w*|sav\w*|invest\w*|financ\w*|debt)\b/i],
  ['travel', /\b(travel\w*|trips?|backpack\w*|journey|road ?trip)\b/i],
  ['mind', /\b(meditat\w*|mindful\w*|journal\w*|sleep|anxiety|calm|breath\w*|wellbeing)\b/i],
  ['craft', /\b(knit\w*|ceramic\w*|pottery|paint\w*|draw\w*|photo\w*|sew\w*|crochet|craft\w*)\b/i],
];

const AUDIENCE_WORDS = /\b(beginners?|newbies|followers|community|students|clients|members|subscribers|readers|parents|teens|moms|dads|women|men|kids|people who|my audience|my circle)\b/i;
const GOAL_WORDS = /\b(gift|perk|freebie|lead magnet|bonus|welcome|thank(?:s| you)|giveaway|reward|members?-only)\b/i;
const FILLER = /^(i want to|i'd like to|i would like to|help me|please|make|create|write|build)\s+/i;

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function detectTheme(text: string): ThemeKey {
  for (const [key, re] of THEMES) if (re.test(text)) return key;
  return 'general';
}

export function extractTopic(text: string): string | null {
  const t = text.trim().replace(FILLER, '');
  const m =
    t.match(/\b(?:guide|ebook|book|intro(?:duction)?|handbook|course)\s+(?:to|about|on|for learning)\s+([^,.;:\n]+?)(?:\s+for\b|\s+so\b|\s+that\b|[,.;:\n]|$)/i) ||
    t.match(/\babout\s+([^,.;:\n]+?)(?:\s+for\b|[,.;:\n]|$)/i) ||
    t.match(/\b(?:learn|learning|start|starting)\s+([^,.;:\n]+?)(?:\s+for\b|[,.;:\n]|$)/i);
  let topic = m ? m[1] : null;
  if (!topic) {
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length === 0) return null;
    // A single word or two is still a topic — just a vague one.
    if (words.length <= 3) topic = words.join(' ');
    else return null;
  }
  topic = topic.replace(/^(a|an|the|my|reading|doing)\s+/i, '').replace(/\s+(one card a day|for a week|in a week).*$/i, '').trim();
  if (!/[a-z]{3,}/i.test(topic)) return null;
  return topic.length > 48 ? topic.slice(0, 48).trim() + '…' : topic;
}

export function extractAudience(text: string): string | null {
  const m = text.match(/\bfor\s+(?:my\s+)?((?:[\w'-]+\s+){0,5}?(?:beginners?|followers|community|students|clients|members|subscribers|readers|parents|teens|people|kids|friends|audience|circle|newsletter)(?:\s+(?:who|on|in)\s+[^,.;\n]{0,40})?)/i);
  if (m) return cap(m[1].trim());
  const b = text.match(/\b(total beginners|complete beginners|beginners|newbies)\b/i);
  if (b) return cap(b[1]);
  if (AUDIENCE_WORDS.test(text)) return 'Your community';
  return null;
}

export function extractGoal(text: string): string | null {
  const m = text.match(GOAL_WORDS);
  if (!m) return null;
  const w = m[1].toLowerCase();
  if (w.startsWith('lead')) return 'Grow your audience';
  if (w.startsWith('thank')) return 'A thank-you for your community';
  if (w.startsWith('welcome')) return 'A welcome gift for new members';
  return 'A gift for your community';
}

export function analyze(brief: Brief): Analysis {
  const d = brief.file?.digest;
  const text = [brief.prompt, brief.file?.text?.slice(0, 2000) ?? '', d?.keywords.join(' ') ?? ''].join(' ');
  const words = brief.prompt.trim().split(/\s+/).filter(Boolean).length;
  const fromFile = d ? d.titleGuess && d.titleGuess.split(/\s+/).length <= 5 ? d.titleGuess : d.keywords[0] ?? null : null;
  const topic = brief.answers.topic || extractTopic(brief.prompt) || fromFile || (brief.file ? 'your notes' : null);
  const audience = brief.answers.audience || extractAudience(brief.prompt);
  const goal = brief.answers.goal || extractGoal(brief.prompt);
  const tone = brief.answers.tone || (/\b(warm|calm|fun|playful|serious|friendly|mystic\w*)\b/i.exec(brief.prompt)?.[1] ?? null);
  const theme = detectTheme(text + ' ' + (topic ?? ''));
  const missing: Analysis['missing'] = [];
  const topicTooThin = !topic || (words <= 2 && !brief.file && !brief.answers.topic && words > 0 && !/\s/.test(topic) && topic.length < 4);
  if (!topic || topicTooThin) missing.push('topic');
  if (!audience) missing.push('audience');
  if (!goal) missing.push('goal');
  return {
    topic: topic ? cap(topic) : null,
    audience,
    goal,
    tone: tone ? cap(tone) : null,
    theme,
    scenario: theme === 'tarot' ? 'tarot' : 'generic',
    missing,
    words,
  };
}

/** Is the brief good enough to write a useful book without asking anything? */
export function needsQuestions(a: Analysis, brief: Brief) {
  const unanswered = a.missing.filter((m) => !brief.skipped.includes(m));
  return unanswered.length > 0 && (unanswered.includes('topic') || unanswered.includes('audience') || a.words < 8);
}

export const THEME_LABEL: Record<ThemeKey, string> = {
  tarot: 'Tarot & ritual',
  plants: 'Plants & garden',
  baking: 'Food & baking',
  fitness: 'Movement',
  money: 'Money',
  travel: 'Travel',
  mind: 'Calm & mind',
  craft: 'Making & craft',
  general: 'Practical guide',
};
