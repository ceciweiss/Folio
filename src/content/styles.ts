import type { Analysis, Brief, ThemeKey } from '../types';

// Book styles: palette + typefaces + illustration treatment. Deliberately divergent
// from Folio's own UI. Folio ranks them against the mood of the brief and explains why.

export type IllusStyle = 'line' | 'woodcut' | 'stamp' | 'shapes' | 'none';
export type DisplayFont = 'instrument' | 'cormorant' | 'fraunces' | 'dmserif' | 'syne' | 'archivo';
export type BodyFont = 'grotesk' | 'inter' | 'baskerville' | 'mono';
type Mood = 'mystic' | 'calm' | 'warm' | 'playful' | 'bold' | 'botanical' | 'earthy' | 'minimal' | 'vintage' | 'fresh';

export interface Palette6 {
  name: string;
  page: string; // page background
  ink: string; // text + line art
  head: string; // titles
  accent: string; // second ink: bullets, quote rule, illustration fill
  soft: string; // tip boxes, illustration soft fill
  cover: string; // cover background
  coverInk: string; // cover text + line art
}

export interface BookStyle {
  id: string;
  name: string;
  moods: Mood[];
  palette: Palette6;
  covers: Array<{ name: string; bg: string; ink: string; second: string; soft: string; sub: string }>;
  display: DisplayFont;
  displayItalic?: boolean;
  body: BodyFont;
  illus: IllusStyle;
  custom?: boolean;
}

export const DISPLAY_FONTS: Record<DisplayFont, { name: string; stack: string }> = {
  instrument: { name: 'Instrument Serif', stack: '"Instrument Serif", Georgia, serif' },
  cormorant: { name: 'Cormorant', stack: '"Cormorant Garamond", Garamond, Georgia, serif' },
  fraunces: { name: 'Fraunces', stack: '"Fraunces", Georgia, serif' },
  dmserif: { name: 'DM Serif', stack: '"DM Serif Display", Georgia, serif' },
  syne: { name: 'Syne', stack: '"Syne", "Space Grotesk", sans-serif' },
  archivo: { name: 'Archivo Black', stack: '"Archivo Black", "Arial Black", sans-serif' },
};
export const BODY_FONTS: Record<BodyFont, { name: string; stack: string }> = {
  grotesk: { name: 'Space Grotesk', stack: '"Space Grotesk", system-ui, sans-serif' },
  inter: { name: 'Inter', stack: '"Inter", system-ui, sans-serif' },
  baskerville: { name: 'Baskerville', stack: '"Libre Baskerville", Georgia, serif' },
  mono: { name: 'Plex Mono', stack: '"IBM Plex Mono", ui-monospace, monospace' },
};
export const ILLUS: Record<IllusStyle, string> = { line: 'Line', woodcut: 'Woodcut', stamp: 'Stamp', shapes: 'Shapes', none: 'None' };

const P = (name: string, page: string, ink: string, head: string, accent: string, soft: string, cover: string, coverInk: string): Palette6 => ({ name, page, ink, head, accent, soft, cover, coverInk });

export const PALETTES: Palette6[] = [
  P('Pen & lime', '#FFFAF2', '#1E1813', '#1E1813', '#D4F25A', '#F3EADB', '#1E1813', '#F3EADB'),
  P('Celestial', '#FBF6EA', '#1B2340', '#1B2340', '#D9B45A', '#EEE6D2', '#1B2340', '#F3E7C6'),
  P('Sage & clay', '#F2F1E8', '#2F4A3A', '#2F4A3A', '#C7643F', '#DDE5D3', '#DDE5D3', '#2F4A3A'),
  P('Riso pink', '#FFF6F4', '#2B3FB8', '#2B3FB8', '#FF7BA4', '#FBDDE6', '#FF7BA4', '#1E2A8A'),
  P('Dusk', '#F6F2F7', '#3A2D4A', '#3A2D4A', '#F2A07B', '#E7DFF0', '#3A2D4A', '#F7E3D6'),
  P('Kraft', '#F6EEE1', '#3A2A1D', '#5C3F2B', '#CDB08C', '#E9DBC4', '#CDB08C', '#2A1D12'),
  P('Paper & red', '#FAF8F3', '#151515', '#151515', '#E2442F', '#F0ECE3', '#F0ECE3', '#151515'),
  P('Mint fresh', '#F4FBF8', '#14403A', '#14403A', '#3FD3A4', '#DCF3EA', '#14403A', '#DCF3EA'),
];

function covers(p: Palette6) {
  return [
    { name: 'Main', bg: p.cover, ink: p.coverInk, second: p.accent, soft: p.soft, sub: p.coverInk },
    { name: 'Light', bg: p.page, ink: p.ink, second: p.accent, soft: p.soft, sub: p.ink },
    { name: 'Accent', bg: p.accent, ink: p.ink, second: p.page, soft: p.soft, sub: p.ink },
    { name: 'Soft', bg: p.soft, ink: p.head, second: p.accent, soft: p.page, sub: p.ink },
  ];
}

const S = (id: string, name: string, moods: Mood[], pi: number, display: DisplayFont, body: BodyFont, illus: IllusStyle, displayItalic = false): BookStyle => ({
  id,
  name,
  moods,
  palette: PALETTES[pi],
  covers: covers(PALETTES[pi]),
  display,
  displayItalic,
  body,
  illus,
});

export const STYLE_LIBRARY: BookStyle[] = [
  S('celestial', 'Celestial', ['mystic', 'calm', 'vintage'], 1, 'cormorant', 'inter', 'line', true),
  S('herbarium', 'Herbarium', ['botanical', 'earthy', 'calm', 'mystic'], 2, 'fraunces', 'inter', 'woodcut'),
  S('riso-zine', 'Riso zine', ['playful', 'bold', 'fresh'], 3, 'syne', 'grotesk', 'stamp'),
  S('dusk', 'Dusk ritual', ['mystic', 'calm', 'warm'], 4, 'dmserif', 'inter', 'shapes'),
  S('pen-lime', 'Pen & lime', ['minimal', 'bold', 'playful'], 0, 'instrument', 'grotesk', 'line'),
  S('field-notes', 'Field notes', ['earthy', 'vintage', 'warm'], 5, 'fraunces', 'mono', 'woodcut'),
  S('almanac', 'Almanac', ['vintage', 'minimal', 'warm'], 6, 'dmserif', 'baskerville', 'woodcut'),
  S('poster', 'Poster', ['bold', 'playful'], 6, 'archivo', 'inter', 'shapes'),
  S('greenhouse', 'Greenhouse', ['fresh', 'botanical', 'calm'], 7, 'fraunces', 'inter', 'line'),
  S('quiet', 'Quiet', ['minimal', 'calm'], 0, 'cormorant', 'inter', 'none'),
];

const THEME_MOODS: Record<ThemeKey, Mood[]> = {
  tarot: ['mystic', 'calm', 'vintage'],
  plants: ['botanical', 'fresh', 'earthy'],
  baking: ['warm', 'earthy', 'vintage'],
  fitness: ['bold', 'playful', 'fresh'],
  money: ['minimal', 'vintage', 'bold'],
  travel: ['playful', 'vintage', 'fresh'],
  mind: ['calm', 'minimal', 'mystic'],
  craft: ['earthy', 'playful', 'warm'],
  general: ['minimal', 'bold', 'warm'],
};

const TONE_MOODS: Array<[RegExp, Mood]> = [
  [/warm|friendly|kind/i, 'warm'],
  [/calm|gentle|soft|quiet/i, 'calm'],
  [/mystic|spiritual|ritual|magic/i, 'mystic'],
  [/play|fun|light/i, 'playful'],
  [/expert|serious|practical|clear/i, 'minimal'],
];

const MOOD_WORD: Record<Mood, string> = {
  mystic: 'mystical',
  calm: 'calm',
  warm: 'warm',
  playful: 'playful',
  bold: 'bold',
  botanical: 'botanical',
  earthy: 'earthy',
  minimal: 'clean',
  vintage: 'timeless',
  fresh: 'fresh',
};

export function briefMoods(a: Analysis, brief: Brief): Mood[] {
  // The theme's core mood leads; tone words from the brief come next; the rest of the theme follows.
  const theme = THEME_MOODS[a.theme];
  const text = [brief.prompt, brief.answers.tone ?? '', a.tone ?? ''].join(' ');
  const tone = TONE_MOODS.filter(([re]) => re.test(text)).map(([, m]) => m);
  return Array.from(new Set([theme[0], ...tone, ...theme.slice(1)]));
}

/** Ranked by how many moods match the brief (earlier moods weigh more). */
export function suggestStyles(a: Analysis, brief: Brief, round = 0): Array<{ style: BookStyle; why: string }> {
  const moods = briefMoods(a, brief);
  const ranked = STYLE_LIBRARY.map((s) => {
    const shared = moods.filter((m) => s.moods.includes(m));
    const score = shared.reduce((n, m) => n + (moods.length - moods.indexOf(m)), 0);
    return { s, shared, score };
  }).sort((x, y) => y.score - x.score);
  const start = (round * 3) % ranked.length;
  const pick = [0, 1, 2].map((i) => ranked[(start + i) % ranked.length]);
  return pick.map(({ s, shared }) => ({
    style: s,
    why: shared.length ? `Feels ${shared.slice(0, 2).map((m) => MOOD_WORD[m]).join(' and ')}, like your ${a.topic ? a.topic.toLowerCase() + ' guide' : 'brief'}` : 'A contrast to try',
  }));
}

export function customStyle(base: BookStyle, patch: { palette?: Palette6; display?: DisplayFont; body?: BodyFont; illus?: IllusStyle }): BookStyle {
  const palette = patch.palette ?? base.palette;
  return {
    ...base,
    id: 'custom',
    name: 'Custom',
    custom: true,
    palette,
    covers: covers(palette),
    display: patch.display ?? base.display,
    displayItalic: (patch.display ?? base.display) === 'cormorant' || (patch.display === undefined && base.displayItalic),
    body: patch.body ?? base.body,
    illus: patch.illus ?? base.illus,
  };
}

/** CSS variables the book stylesheet reads. */
export function styleVars(st: BookStyle): Record<string, string> {
  const p = st.palette;
  return {
    '--pg-bg': p.page,
    '--pg-ink': p.ink,
    '--pg-head': p.head,
    '--pg-sub': mix(p.ink, p.page, 0.35),
    '--pg-muted': mix(p.ink, p.page, 0.55),
    '--pg-accent': p.accent,
    '--pg-soft': p.soft,
    '--pg-rule': mix(p.ink, p.page, 0.82),
    '--pg-line': p.ink,
    '--bk-display': DISPLAY_FONTS[st.display].stack,
    '--bk-display-style': st.displayItalic ? 'italic' : 'normal',
    '--bk-display-weight': st.display === 'syne' ? '700' : st.display === 'fraunces' ? '500' : '400',
    '--bk-body': BODY_FONTS[st.body].stack,
  };
}

function hex(c: string) {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Blend a toward b by t (0 = a, 1 = b). */
export function mix(a: string, b: string, t: number) {
  const x = hex(a);
  const y = hex(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
