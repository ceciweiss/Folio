export type Involvement = 'intact' | 'reorganize' | 'develop';
export type ThemeKey = 'tarot' | 'plants' | 'baking' | 'fitness' | 'money' | 'travel' | 'mind' | 'craft' | 'general';
export type SourceTag = 'Your words' | 'From your notes' | 'Mixed' | 'Expanded' | 'New' | 'To fill' | 'AI draft';
export type Template = 'pen' | 'riso' | 'kraft';
export type Layout = 'classic' | 'airy' | 'quote';
export type ConceptKey = 'night' | 'single' | 'three' | 'sunmoon' | 'botanical' | 'bigtype';
export type Palette = 'cream' | 'night' | 'aqua' | 'kraft';

export type Block =
  | { id: string; type: 'p'; text: string }
  | { id: string; type: 'h3'; text: string }
  | { id: string; type: 'quote'; text: string }
  | { id: string; type: 'list'; items: string[] }
  | { id: string; type: 'steps'; items: string[] }
  | { id: string; type: 'tip'; text: string }
  | { id: string; type: 'journal'; text: string; lines: number }
  | { id: string; type: 'pagebreak' }
  | { id: string; type: 'image'; src?: string; caption: string }
  | { id: string; type: 'checklist'; title: string; items: string[] }
  | { id: string; type: 'bigquote'; text: string }
  | { id: string; type: 'questions'; items: string[] }
  | { id: string; type: 'week'; title: string };

export interface Chapter {
  id: string;
  title: string;
  summary: string;
  source: SourceTag;
  layout: Layout;
  blocks: Block[];
}

export interface PlanItem { id: string; title: string; summary: string; section?: number }

export interface UploadedFile { name: string; size: number; words: number; pages: number; text?: string; digest?: import('./content/digest').Digest }

export interface Brief {
  prompt: string;
  file: UploadedFile | null;
  involvement: Involvement;
  answers: { topic?: string; audience?: string; goal?: string; tone?: string; example?: string; voice?: 'personal' | 'neutral'; length?: 'quick' | 'short' | 'deep' };
  skipped: string[];
}

export interface Analysis {
  topic: string | null;
  audience: string | null;
  goal: string | null;
  tone: string | null;
  theme: ThemeKey;
  scenario: 'tarot' | 'generic';
  missing: Array<'topic' | 'audience' | 'goal'>;
  words: number;
}

/** Small, concrete changes asked for in "Change one thing". Each one maps to one parameter of the cover. */
export interface CoverTweaks {
  titleScale?: number;
  stars?: number; // star density multiplier
  illus?: import('./content/styles').IllusStyle;
  display?: import('./content/styles').DisplayFont;
  italic?: boolean;
  align?: 'left' | 'center';
}

/** Cover layouts of the cover editor. Older books without one use `concept`. */
export type CoverLayout = 'top' | 'bottom' | 'full' | 'arch' | 'type';
/** An uploaded photo lives in `State.assets` (stored once, not in every undo step). */
export type CoverPhoto = { id: string; tint: boolean };

export interface CoverLook {
  concept: ConceptKey;
  palette: Palette;
  seed: number;
  tweaks?: CoverTweaks;
  layout?: CoverLayout;
  photo?: CoverPhoto | null;
}

export interface CoverState extends CoverLook {
  versions: Array<CoverLook & { id: string; label: string; style?: import('./content/styles').BookStyle }>;
}

export interface Book {
  title: string;
  subtitle: string;
  author: string;
  theme: ThemeKey;
  template: Template;
  typeset?: 'editorial' | 'bookish' | 'modern';
  textSize?: 's' | 'm' | 'l';
  illustrations?: boolean;
  style?: import('./content/styles').BookStyle;
  chapters: Chapter[];
  cover: CoverState;
}

export interface ChatMsg {
  id: string;
  from: 'user' | 'ai';
  text: string;
  summary?: string[];
  undoable?: boolean;
  undone?: boolean;
  chips?: string[];
  before?: Book;
}

export interface Sim {
  upload: boolean;
  generation: boolean;
  save: boolean;
  cover: boolean;
  export: boolean;
}

export type Route =
  | 'welcome' | 'start' | 'questions' | 'title' | 'outline' | 'generating' | 'editor' | 'cover' | 'export' | 'share' | 'read';
