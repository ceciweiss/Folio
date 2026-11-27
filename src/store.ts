import { useSyncExternalStore } from 'react';
import type { Analysis, Book, Brief, ChatMsg, PlanItem, Route, Sim } from './types';

export interface State {
  brief: Brief;
  analysis: Analysis | null;
  titleRound: number;
  title: string | null;
  customTitle: string;
  author: string;
  plan: PlanItem[];
  book: Book | null;
  past: Book[];
  future: Book[];
  current: number;
  chat: ChatMsg[];
  firstLook: { cover: boolean; plan: boolean; chapter: boolean; dismissed: boolean };
  saveState: 'saved' | 'saving' | 'error';
  lastSaved: number | null;
  exportSettings: { format: 'pdf' | 'epub'; includeCover: boolean; aboutPage: boolean };
  exportedAt: number | null;
  reached: number;
  sim: Sim;
  theme: 'light' | 'dark';
  toast: { id: number; text: string; undo?: boolean } | null;
  coverNext: 'editor' | 'export';
  /** Uploaded images by id (data URLs). Kept out of the book so undo steps don't copy them. */
  assets: Record<string, string>;
}

const KEY = 'folio:v1';

export const initialState = (): State => ({
  brief: { prompt: '', file: null, involvement: 'reorganize', answers: {}, skipped: [] },
  analysis: null,
  titleRound: 0,
  title: null,
  customTitle: '',
  author: '',
  plan: [],
  book: null,
  past: [],
  future: [],
  current: 0,
  chat: [],
  firstLook: { cover: false, plan: false, chapter: false, dismissed: false },
  saveState: 'saved',
  lastSaved: null,
  exportSettings: { format: 'pdf', includeCover: true, aboutPage: true },
  exportedAt: null,
  reached: 0,
  sim: { upload: false, generation: false, save: false, cover: false, export: false },
  theme: 'light',
  toast: null,
  coverNext: 'editor',
  assets: {},
});

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...initialState(), ...JSON.parse(raw), toast: null, saveState: 'saved' };
  } catch {
    /* storage unavailable: start fresh */
  }
  return initialState();
}

let state: State = load();
const listeners = new Set<() => void>();
let persistTimer: number | undefined;

export function getState() {
  return state;
}

export function setState(patch: Partial<State> | ((s: State) => Partial<State>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  listeners.forEach((l) => l());
  window.clearTimeout(persistTimer);
  persistTimer = window.setTimeout(() => {
    try {
      const { toast, ...rest } = state;
      localStorage.setItem(KEY, JSON.stringify(rest));
    } catch {
      /* ignore quota / private mode */
    }
  }, 250);
}

export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}

export function resetAll() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  const sim = state.sim;
  const theme = state.theme;
  state = { ...initialState(), sim, theme };
  listeners.forEach((l) => l());
}

/* ---------------- routing (hash based: works on Vercel and as one file) ---------------- */

export const STEPS: Array<{ key: string; label: string; routes: Route[] }> = [
  { key: 'idea', label: 'Idea', routes: ['start', 'questions'] },
  { key: 'title', label: 'Title', routes: ['title'] },
  { key: 'outline', label: 'Outline', routes: ['outline'] },
  { key: 'draft', label: 'Draft', routes: ['generating', 'editor'] },
  { key: 'cover', label: 'Cover', routes: ['cover'] },
];

// Preview, export and share come after the last step: every step shows as done.
export const stepIndex = (r: Route) => (r === 'export' || r === 'share' ? STEPS.length : Math.max(0, STEPS.findIndex((s) => s.routes.includes(r))));

export function routeFromHash(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split('?')[0] as Route;
  const ok: Route[] = ['welcome', 'start', 'questions', 'title', 'outline', 'generating', 'editor', 'cover', 'export', 'share', 'read'];
  return ok.includes(h) ? h : 'welcome';
}

export function go(r: Route) {
  const i = stepIndex(r);
  if (i > state.reached) setState({ reached: i });
  if (routeFromHash() === r) return;
  window.location.hash = `/${r}`;
  window.scrollTo({ top: 0 });
}

/* ---------------- book history (undo / redo) + simulated autosave ---------------- */

let saveTimer: number | undefined;

export function simulateSave() {
  window.clearTimeout(saveTimer);
  setState({ saveState: 'saving' });
  saveTimer = window.setTimeout(() => {
    if (state.sim.save) {
      setState((s) => ({ saveState: 'error', sim: { ...s.sim, save: false } }));
    } else {
      setState({ saveState: 'saved', lastSaved: Date.now() });
    }
  }, 650);
}

export function commit(book: Book) {
  setState((s) => ({ book, past: s.book ? [...s.past.slice(-49), s.book] : s.past, future: [] }));
  simulateSave();
}

export function undo() {
  const s = state;
  if (!s.past.length || !s.book) return false;
  const prev = s.past[s.past.length - 1];
  setState({ book: prev, past: s.past.slice(0, -1), future: [s.book, ...s.future] });
  simulateSave();
  return true;
}

export function redo() {
  const s = state;
  if (!s.future.length || !s.book) return false;
  const [next, ...rest] = s.future;
  setState({ book: next, past: [...s.past, s.book], future: rest });
  simulateSave();
  return true;
}

let toastN = 0;
let toastTimer: number | undefined;
let toastUndo: (() => void) | null = null;
/** Short confirmation. Pass `onUndo` (or `true` for book history undo) to show an Undo action. */
export function toast(text: string, onUndo?: (() => void) | boolean) {
  window.clearTimeout(toastTimer);
  toastUndo = onUndo === true ? () => void undo() : typeof onUndo === 'function' ? onUndo : null;
  setState({ toast: { id: ++toastN, text, undo: !!toastUndo } });
  toastTimer = window.setTimeout(() => setState({ toast: null }), 6000);
}
export function runToastUndo() {
  toastUndo?.();
  toastUndo = null;
  setState({ toast: null });
}
