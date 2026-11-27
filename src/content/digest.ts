// Reads a creator's file in the browser and synthesizes it: sections, key ideas,
// topics. No backend — extractive summarization (term frequency + sentence scoring),
// so every "idea" Folio shows is a real sentence from the file.

export interface DigestSection {
  title: string;
  paragraphs: string[];
  key: string[]; // most representative sentences of the section
  keyword: string;
}

export interface Digest {
  lang: 'en' | 'es';
  words: number;
  pages: number;
  pagesRead: number;
  truncated: boolean;
  titleGuess: string | null;
  keywords: string[];
  keySentences: string[];
  sections: DigestSection[];
  ideas: number;
}

const MAX_PDF_PAGES = 60;
const MAX_CHARS = 250_000;

const STOP = new Set(
  (
    'a an the and or but if then so of to in on at by for with from as is are was were be been being it its this that these those there here i you he she we they me my your our their his her them us do does did done not no yes can could would should will just than too very also into about over under after before again more most some such only own same other each few both all any how what when where which who why because while during through up down out off once until once whose ' +
    'el la los las un una unos unas y o pero si entonces de del al a en por para con sin sobre como es son era eran ser fue fueron está están este esta estos estas ese esa esos esas eso esto lo le les se su sus mi mis tu tus nuestro nuestra que qué cual cuál quien cuando donde porque muy más menos ya no sí también hay tiene tienen puede pueden cada todo toda todos todas otro otra otros otras entre hasta desde hacia durante así sólo solo nos me te mismo misma'
  ).split(/\s+/),
);

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------------------------------------------------------------- */
/* Text extraction                                                   */
/* ---------------------------------------------------------------- */

export type Extracted = { text: string; headings: string[]; pages: number; pagesRead: number };

async function fromDocx(file: File): Promise<Extracted> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xml = await zip.file('word/document.xml')?.async('string');
  if (!xml) throw new Error('unreadable');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const out: string[] = [];
  const headings: string[] = [];
  for (const p of Array.from(doc.getElementsByTagNameNS(W, 'p'))) {
    const text = Array.from(p.getElementsByTagNameNS(W, 't')).map((t) => t.textContent ?? '').join('').trim();
    if (!text) continue;
    const style = p.getElementsByTagNameNS(W, 'pStyle')[0]?.getAttributeNS(W, 'val') ?? '';
    if (/heading|title|t[ií]tulo/i.test(style)) {
      headings.push(text);
      out.push(`# ${text}`);
    } else out.push(text);
  }
  const words = out.join(' ').split(/\s+/).length;
  return { text: out.join('\n\n'), headings, pages: Math.max(1, Math.round(words / 350)), pagesRead: Math.max(1, Math.round(words / 350)) };
}

async function fromPdf(file: File, onProgress?: (read: number, total: number) => void): Promise<Extracted> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // Run pdf.js on the main thread (no separate worker file), so it also works in the one-file build.
  const g = globalThis as unknown as { pdfjsWorker?: unknown };
  if (!g.pdfjsWorker) g.pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const total = pdf.numPages;
  const n = Math.min(total, MAX_PDF_PAGES);
  const pages: string[] = [];
  for (let i = 1; i <= n; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    let lastY: number | null = null;
    let line = '';
    const lines: string[] = [];
    for (const it of content.items as Array<{ str: string; transform: number[]; hasEOL?: boolean }>) {
      const y = it.transform?.[5] ?? 0;
      if (lastY !== null && Math.abs(y - lastY) > 2 && line) {
        lines.push(line.trim());
        line = '';
      }
      line += it.str + (it.hasEOL ? '' : '');
      lastY = y;
    }
    if (line.trim()) lines.push(line.trim());
    // Rebuild paragraphs: a line ending with punctuation closes a paragraph.
    const paras: string[] = [];
    let buf = '';
    for (const l of lines) {
      buf += (buf ? ' ' : '') + l;
      if (/[.!?:"”»]$/.test(l) || l.length < 40) {
        paras.push(buf);
        buf = '';
      }
    }
    if (buf) paras.push(buf);
    pages.push(paras.join('\n\n'));
    onProgress?.(i, n);
    if (pages.join('').length > MAX_CHARS) break;
  }
  return { text: pages.join('\n\n'), headings: [], pages: total, pagesRead: pages.length };
}

export async function extractText(file: File, onProgress?: (read: number, total: number) => void): Promise<Extracted> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'txt' || ext === 'md') {
    const text = await file.text();
    const headings = Array.from(text.matchAll(/^#{1,3}\s+(.+)$/gm)).map((m) => m[1].trim());
    const words = text.split(/\s+/).length;
    return { text, headings, pages: Math.max(1, Math.round(words / 350)), pagesRead: Math.max(1, Math.round(words / 350)) };
  }
  if (ext === 'docx') return fromDocx(file);
  if (ext === 'pdf') return fromPdf(file, onProgress);
  throw new Error('unsupported');
}

/* ---------------------------------------------------------------- */
/* Synthesis                                                         */
/* ---------------------------------------------------------------- */

const tokens = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFC')
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOP.has(w));

const sentencesOf = (p: string) => (p.match(/[^.!?¿¡]+[.!?]+["”»']?|[^.!?]+$/g) ?? [p]).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 5);

function isHeadingLine(line: string) {
  const t = line.trim();
  if (/^#{1,3}\s/.test(t)) return true;
  const words = t.split(/\s+/);
  return words.length <= 8 && t.length < 70 && !/[.,;:!?]$/.test(t) && /^[\p{Lu}0-9]/u.test(t);
}

function topTerms(text: string, n: number, exclude: string[] = []) {
  const f = new Map<string, number>();
  for (const w of tokens(text)) if (!exclude.includes(w)) f.set(w, (f.get(w) ?? 0) + 1);
  return [...f.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w);
}

function scoreSentences(sents: string[], freq: Map<string, number>) {
  return sents
    .map((s) => {
      const t = tokens(s);
      const score = t.reduce((n, w) => n + (freq.get(w) ?? 0), 0) / Math.max(6, t.length) / (s.length > 220 ? 2 : 1);
      return { s, score };
    })
    .sort((a, b) => b.score - a.score);
}

export function synthesize(x: Extracted): Digest {
  const raw = x.text.replace(/\r/g, '').slice(0, MAX_CHARS);
  const blocks = raw
    .split(/\n\s*\n|\n(?=#)/)
    .map((b) => b.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);

  const all = tokens(raw);
  const freq = new Map<string, number>();
  for (const w of all) freq.set(w, (freq.get(w) ?? 0) + 1);
  const esHits = raw.toLowerCase().match(/\b(el|la|los|las|que|para|con|una|del)\b/g)?.length ?? 0;
  const enHits = raw.toLowerCase().match(/\b(the|and|with|that|for|you|your|this)\b/g)?.length ?? 0;
  const lang: 'en' | 'es' = esHits > enHits ? 'es' : 'en';

  // 1) Sections from headings when the file has them.
  const sections: Array<{ title: string; paragraphs: string[] }> = [];
  let cur: { title: string; paragraphs: string[] } | null = null;
  const hasHeadings = blocks.filter((b) => isHeadingLine(b)).length >= 3;
  for (const b of blocks) {
    if (hasHeadings && isHeadingLine(b)) {
      cur = { title: b.replace(/^#{1,3}\s+/, '').trim(), paragraphs: [] };
      sections.push(cur);
    } else if (b.split(/\s+/).length >= 6) {
      if (!cur) {
        cur = { title: '', paragraphs: [] };
        sections.push(cur);
      }
      cur.paragraphs.push(b);
    }
  }
  let secs = sections.filter((s) => s.paragraphs.length);

  // 2) No headings: split into ~6 even chunks and name each by its own top term.
  if (!hasHeadings || secs.length < 3) {
    const paras = blocks.filter((b) => b.split(/\s+/).length >= 6);
    const k = Math.min(6, Math.max(3, Math.round(paras.length / 3)));
    const size = Math.ceil(paras.length / k) || 1;
    secs = [];
    for (let i = 0; i < paras.length; i += size) secs.push({ title: '', paragraphs: paras.slice(i, i + size) });
  }
  const globalTop = topTerms(raw, 3);
  const used = new Set<string>();
  const out: DigestSection[] = secs.slice(0, 8).map((s) => {
    const text = s.paragraphs.join(' ');
    const kw = topTerms(text, 4, globalTop.slice(0, 1)).find((w) => !used.has(w)) ?? topTerms(text, 1)[0] ?? 'notes';
    used.add(kw);
    const key = scoreSentences(s.paragraphs.flatMap(sentencesOf), freq)
      .slice(0, 3)
      .map((x) => x.s);
    return {
      title: s.title || cap(kw),
      paragraphs: s.paragraphs.slice(0, 10).map((p) => (p.length > 900 ? p.slice(0, 900).replace(/\s\S*$/, '') + '…' : p)),
      key,
      keyword: kw,
    };
  });

  const allSentences = blocks.flatMap(sentencesOf);
  const keySentences = scoreSentences(allSentences, freq)
    .slice(0, 8)
    .map((x) => x.s)
    .filter((s, i, arr) => arr.indexOf(s) === i)
    .slice(0, 6);
  const firstHeading = x.headings[0] ?? (hasHeadings ? secs[0]?.title : null);

  return {
    lang,
    words: raw.split(/\s+/).filter(Boolean).length,
    pages: x.pages,
    pagesRead: x.pagesRead,
    truncated: x.pagesRead < x.pages || x.text.length > MAX_CHARS,
    titleGuess: firstHeading && firstHeading.split(/\s+/).length <= 8 ? firstHeading : null,
    keywords: topTerms(raw, 8),
    keySentences,
    sections: out,
    ideas: Math.max(out.length, Math.round(allSentences.length / 3)),
  };
}

/** Small UI labels inside the book, in the language of the creator's notes. */
export const L10N = {
  en: { inShort: 'In short', tryThis: 'Try this', yourNotes: 'From your notes', reflect: 'Your turn · what stayed with you?' },
  es: { inShort: 'En pocas palabras', tryThis: 'Probalo', yourNotes: 'De tus notas', reflect: 'Tu turno · ¿qué te quedó?' },
};
