import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { BookLoader, Button, Callout, SourceTagEl, StepActions } from '../components/ui';
import { CoverArt, defaultPalette } from '../components/CoverArt';
import { analyze } from '../content/analyze';
import { sourceForItem, subtitleFor, writeChapter, wordsIn } from '../content/books';
import { getState, go, setState, useStore } from '../store';
import type { Analysis, Book, Brief, Involvement, PlanItem, SourceTag } from '../types';
import { defaultConcept } from './Title';
import { suggestStyles } from '../content/styles';

type Item = { label: string; step: number; chapter?: number; head: string; detail: string; tag?: SourceTag; ms: number };

const STEP_NAMES = ['Reading', 'Planning', 'Writing chapters', 'Designing the cover', 'Laying out pages'];

// Chapter-specific copy so people see real work, not a spinner. Keyed by mode.
const TAROT_COPY: Record<string, Partial<Record<Involvement | 'none', [string, string]>>> = {
  'Before you start': {
    none: ['Writing “Before you start”', 'A calm first step: choosing a deck, a quiet moment and one intention.'],
    intact: ['Placing “Before you start”', 'Your words, as written. Adding a heading and a short checklist layout.'],
    reorganize: ['Writing “Before you start”', 'Turning your notes on choosing a deck into a calm first step.'],
    develop: ['Expanding “Before you start”', 'Your note was two lines. Growing it into how to choose a deck, a place and an intention.'],
  },
  'Day 1 — The Fool': {
    none: ['Writing Day 1 — The Fool', 'Starting with beginnings, so readers begin without fear.'],
    intact: ['Placing Day 1 — The Fool', 'Keeping your paragraph on beginnings intact. Pulling one line out as a quote.'],
    reorganize: ['Writing Day 1 — The Fool', 'Moving your paragraph on beginnings to the start, so readers begin without fear.'],
    develop: ['Expanding Day 1 — The Fool', 'Adding a short reading exercise to your idea about beginnings.'],
  },
  'Day 2 — The Magician': {
    none: ['Writing Day 2 — The Magician', 'Introducing the four suits through the tools on his table.'],
    intact: ['Placing Day 2 — The Magician', 'Your words, as written.'],
    reorganize: ['Writing Day 2 — The Magician', 'Mixing your notes with a small practice: lay out the tools you already have.'],
    develop: ['Expanding Day 2 — The Magician', 'Turning one note into a practice with three steps and an example.'],
  },
  'Day 3 — The High Priestess': {
    none: ['Writing Day 3 — The High Priestess', 'Building a five-minute listening ritual for before you look anything up.'],
    intact: ['Placing Day 3 — The High Priestess', 'Your words, as written.'],
    reorganize: ['Writing Day 3 — The High Priestess', 'Your note says “listen first”. Building the chapter around it.'],
    develop: ['Expanding Day 3 — The High Priestess', 'From “listen first” to a guided 5-minute listening ritual.'],
  },
  'Days 4–6 — Read the story': {
    none: ['Writing Days 4–6 — Read the story', 'Three cards, three mornings, one story. Three questions to ask every card.'],
    intact: ['Days 4–6 aren’t in your notes', 'You asked to keep your text intact, so this chapter stays as a page for you to fill.'],
    reorganize: ['Writing Days 4–6 — Read the story', 'Your notes don’t cover these days, so this part is new. It’ll be marked for you to check.'],
    develop: ['Writing Days 4–6 — Read the story', 'New chapter: connecting three cards into one story. Marked for you to check.'],
  },
  'Day 7 — Your first spread': {
    none: ['Writing Day 7 — Your first spread', 'Past, present, next step — with a worked example reading.'],
    intact: ['Placing Day 7 — Your first spread', 'Your 3-card spread, as written.'],
    reorganize: ['Writing Day 7 — Your first spread', 'Using the 3-card spread from your notes, step by step.'],
    develop: ['Expanding Day 7 — Your first spread', 'Your spread plus a worked example reading.'],
  },
  'Keep going': {
    none: ['Writing “Keep going”', 'A 30-day journal page readers can print, and a warm goodbye.'],
    intact: ['Placing “Keep going”', 'Your closing words, as written.'],
    reorganize: ['Writing “Keep going”', 'Adding a 30-day journal page readers can print.'],
    develop: ['Writing “Keep going”', 'A 30-day journal page and three next steps for curious readers.'],
  },
};

function buildItems(plan: PlanItem[], a: Analysis, brief: Brief, title: string): Item[] {
  const mode: Involvement | 'none' = brief.file ? brief.involvement : 'none';
  const aud = brief.answers.audience ?? a.audience ?? 'beginners';
  // "Instagram community" → "your Instagram community"; "Total beginners" → "total beginners"
  const who = /community|followers|students|clients|members|subscribers|readers|circle|audience/i.test(aud) ? `your ${aud.replace(/^(my|your)\s+/i, '').replace(/^[A-Z](?=[a-z]+\s(community|followers|students|clients|members|subscribers|readers|circle|audience))/, (c) => (/^(Instagram|TikTok|YouTube|Patreon)/.test(aud.replace(/^(my|your)\s+/i, '')) ? c : c.toLowerCase()))}` : aud.toLowerCase();
  const d = brief.file?.digest;
  const shortQ = (t: string, n = 80) => (t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t);
  const items: Item[] = [
    {
      label: 'Understanding your brief',
      step: 0,
      head: brief.file ? 'Reading your notes and your brief' : 'Reading your brief',
      detail: d
        ? `Read ${d.pagesRead.toLocaleString()}${d.truncated ? ` of ${d.pages.toLocaleString()}` : ''} pages and found ${d.ideas} ideas${d.keySentences[0] ? `, like “${shortQ([...d.keySentences].sort((x, y) => x.length - y.length)[0]).replace(/[.!?]+$/, '')}”` : ''}.`
        : brief.file ? `Found ${brief.file.pages} pages and about ${Math.max(6, Math.round(brief.file.words / 110))} ideas worth keeping.` : `A ${a.topic?.toLowerCase() ?? 'short'} guide for ${who}${brief.answers.tone ? `, ${brief.answers.tone.toLowerCase()}` : ''}.`,
      ms: 1500,
    },
    {
      label: 'Planning chapters',
      step: 1,
      head: d ? `Turning your ${d.sections.length} sections into ${plan.length} chapters` : { none: `Shaping ${plan.length} chapters for ${who}`, intact: 'Finding the chapters in your notes', reorganize: `Shaping ${plan.length} chapters for ${who}`, develop: 'Planning a fuller guide from your notes' }[mode],
      detail: { none: 'Ordering them from first step to first win.', intact: 'Keeping your order. Only adding headings so readers can find their way.', reorganize: 'Moving your ideas into an order that goes from first step to first win.', develop: 'Your notes give the skeleton. Adding the steps a beginner needs between them.' }[mode],
      ms: 1400,
    },
  ];
  plan.forEach((c, i) => {
    const sec = d && c.section !== undefined ? d.sections[c.section] : undefined;
    const fromFile: [string, string] | undefined = sec
      ? {
          intact: [`Placing “${c.title}”`, `Your ${sec.paragraphs.length} paragraphs on ${sec.keyword}, as written.`],
          reorganize: [`Writing “${c.title}”`, `Ordering your ${sec.paragraphs.length} paragraphs on ${sec.keyword} and pulling out the key idea.`],
          develop: [`Expanding “${c.title}”`, `Building on “${shortQ(sec.key[0] ?? sec.paragraphs[0], 70).replace(/[.!?]+$/, '')}”.`],
        }[brief.involvement] as [string, string]
      : undefined;
    const copy = fromFile ?? (d ? undefined : TAROT_COPY[c.title]?.[mode]);
    const tag = sourceForItem(c, i, brief);
    items.push({
      label: c.title,
      step: 2,
      chapter: i,
      head: copy?.[0] ?? `${tag === 'To fill' ? 'Leaving room for' : 'Writing'} “${c.title}”`,
      detail: copy?.[1] ?? (tag === 'New' ? `Not in your notes, so this part is new: ${c.summary.toLowerCase()}. Marked for you to check.` : `${c.summary}, in plain words for ${who}.`),
      tag,
      ms: 1250,
    });
  });
  const concept = defaultConcept(a.theme);
  items.push({ label: 'Designing your cover', step: 3, head: 'Designing your cover', detail: `A ${concept === 'night' ? 'night-sky' : concept === 'botanical' ? 'botanical' : 'single-object'} illustration in two inks, drawn from the ${a.theme === 'general' ? 'topic' : a.theme} theme — with “${title}” set by hand. You can refine it later.`, ms: 1800 });
  items.push({ label: 'Laying out pages', step: 4, head: `Laying out about ${plan.length * 3 + 3} pages`, detail: 'Chapter openers, pull quotes and room to breathe.', ms: 1400 });
  return items;
}

export function Generating() {
  const plan = useStore((s) => s.plan);
  const brief = useStore((s) => s.brief);
  const book = useStore((s) => s.book);
  const titleSel = useStore((s) => (s.title === '__custom__' ? s.customTitle : s.title)) || 'Untitled';
  const author = useStore((s) => s.author);
  const a = useMemo(() => analyze(brief), [brief]);
  const items = useMemo(() => buildItems(plan, a, brief, titleSel), [plan, a, brief, titleSel]);
  const complete = !!book && book.chapters.length === plan.length && book.chapters.length > 0;
  const [pos, setPos] = useState(complete ? items.length : 0);
  const [status, setStatus] = useState<'running' | 'error' | 'done'>(complete ? 'done' : 'running');

  // Create the book skeleton once.
  useEffect(() => {
    if (getState().book) return;
    const concept = defaultConcept(a.theme);
    const skeleton: Book = {
      title: titleSel,
      subtitle: subtitleFor(a),
      author,
      theme: a.theme,
      template: 'pen',
      style: suggestStyles(a, brief)[0].style,
      chapters: [],
      cover: { concept, palette: defaultPalette(concept), seed: 3, layout: 'top', versions: [{ id: 'v1', concept, palette: defaultPalette(concept), seed: 3, layout: 'top', label: 'First draft' }] },
    };
    setState({ book: skeleton, analysis: a });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (status !== 'running') return;
    if (pos >= items.length) {
      setStatus('done');
      return;
    }
    const it = items[pos];
    const t = window.setTimeout(() => {
      if (it.chapter !== undefined) {
        const s = getState();
        if (s.sim.generation && it.chapter === Math.min(3, plan.length - 1)) {
          setState({ sim: { ...s.sim, generation: false } });
          setStatus('error');
          return;
        }
        const ch = writeChapter(plan[it.chapter], it.chapter, a, brief);
        if (s.book) {
          const chapters = s.book.chapters.filter((c) => c.id !== ch.id);
          setState({ book: { ...s.book, chapters: [...chapters, ch] } });
        }
      }
      setPos((p) => p + 1);
    }, it.ms);
    return () => window.clearTimeout(t);
  }, [pos, status, items, plan, a, brief]);

  const cur = items[Math.min(pos, items.length - 1)];
  const step = status === 'done' ? 5 : cur.step;
  const writing = cur.chapter !== undefined ? plan[cur.chapter] : null;
  const lastWritten = book?.chapters[book.chapters.length - 1];
  const coverReady = pos > items.findIndex((i) => i.step === 3) || status === 'done';
  const words = book ? book.chapters.reduce((n, c) => n + wordsIn(c.blocks), 0) : 0;
  const tags = book ? book.chapters.map((c) => c.source) : [];
  const fromNotes = tags.filter((t) => t === 'From your notes' || t === 'Your words' || t === 'Mixed' || t === 'Expanded').length;
  const newOnes = tags.filter((t) => t === 'New' || t === 'To fill').length;

  return (
    <main className="screen generating" id="main">
      <section className="g-main">

        {status === 'done' ? (
          <div className="g-done">
            <h1 className="display-l">
              <em>{book?.title}</em> is ready.
            </h1>
            <p className="lede">
              {plan.length} chapters · {Math.max(10, Math.round(words / 200))} min read
              {newOnes ? ` · ${newOnes} new ${newOnes === 1 ? 'chapter' : 'chapters'} marked for review` : ''}
            </p>
          </div>
        ) : (
          <div className="g-head" aria-live="polite">
            <div className="g-loader">{status === 'error' ? <span className="g-err-ic"><Icon name="alert" size={26} /></span> : <BookLoader />}</div>
            <div>
              <h1 className="h1-sm">{status === 'error' ? `Writing stopped at ${writing?.title ?? 'a chapter'}` : cur.head}</h1>
              <p className="lede">{status === 'error' ? 'The connection dropped.' : cur.detail}</p>
            </div>
          </div>
        )}

        <div className={`g-steps ${status === 'done' ? 'is-complete' : ''}`} role="progressbar" aria-label="Generation steps" aria-valuemin={0} aria-valuemax={5} aria-valuenow={step}>
          {STEP_NAMES.map((n, i) => (
            <div key={n} className={`g-step ${i < step ? 'is-done' : i === step ? (status === 'error' ? 'is-error' : 'is-active') : ''}`}>
              <span className="g-bar">
                <span />
              </span>
              <span className="g-step-name">{n}</span>
            </div>
          ))}
        </div>

        {status === 'error' && (
          <Callout
            tone="error"
            title={`${pos - 2} of ${plan.length} chapters saved`}
            actions={
              <>
                <Button size="sm" icon="refresh" onClick={() => setStatus('running')}>
                  Retry from {writing?.title}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => go('start')}>
                  Edit brief
                </Button>
                <Button size="sm" variant="ghost" onClick={() => go('outline')}>
                  Back to outline
                </Button>
              </>
            }
          >
            Retry picks up from here.
          </Callout>
        )}

        <ol className={`checklist ${status === 'done' ? 'is-complete' : ''}`}>
          {items.map((it, i) => {
            const st = i < pos ? 'done' : i === pos ? (status === 'error' ? 'failed' : status === 'done' ? 'done' : 'active') : 'queued';
            return (
              <li key={i} className={`check-item is-${st} ${it.chapter !== undefined ? 'is-chapter' : ''}`}>
                <span className="ci-icon" aria-label={st}>
                  {st === 'done' ? <Icon name="check" size={14} stroke={2.6} /> : st === 'failed' ? <Icon name="x" size={14} stroke={2.6} /> : st === 'active' ? <span className="ci-dot" /> : null}
                </span>
                <span className="ci-label">{it.label}</span>
                {it.tag && (st === 'done' || st === 'active') && <SourceTagEl source={it.tag} />}
                {st === 'failed' && <span className="ci-fail">Stopped</span>}
              </li>
            );
          })}
        </ol>
        {status === 'done' && (
          <StepActions>
            <Button size="lg" onClick={() => go('editor')} autoFocus>
              Open my book
            </Button>
          </StepActions>
        )}
      </section>

    </main>
  );
}
