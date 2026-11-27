import type * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, StepActions } from '../components/ui';
import { analyze } from '../content/analyze';
import { makePlan, titleOptions } from '../content/books';
import { getState, go, setState, useStore } from '../store';
import type { ConceptKey, ThemeKey } from '../types';

export const defaultConcept = (t: ThemeKey): ConceptKey => (t === 'tarot' ? 'night' : t === 'plants' ? 'botanical' : t === 'mind' ? 'sunmoon' : 'single');

export function Title() {
  const brief = useStore((s) => s.brief);
  const round = useStore((s) => s.titleRound);
  const title = useStore((s) => s.title);
  const custom = useStore((s) => s.customTitle);
  const author = useStore((s) => s.author);
  const a = useMemo(() => analyze(brief), [brief]);
  const opts = useMemo(() => titleOptions(a, round), [a, round]);
  const isCustom = title === '__custom__';
  const [phase, setPhase] = useState<'idle' | 'out' | 'in'>('idle');

  function shuffle() {
    if (phase !== 'idle') return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return setState({ titleRound: round + 1, title: null });
    setPhase('out');
    window.setTimeout(() => {
      setState({ titleRound: round + 1, title: null });
      setPhase('in');
      window.setTimeout(() => setPhase('idle'), 700);
    }, 380);
  }
  const finalTitle = isCustom ? custom.trim() : title ?? '';

  useEffect(() => {
    if (!title) setState({ title: opts[0].title });
  }, [title, opts]);

  function next() {
    if (!finalTitle) return document.getElementById('custom-title')?.focus();
    const s = getState();
    const patch: Parameters<typeof setState>[0] = { analysis: a };
    // Keep the plan if the creator already edited it, otherwise draft a new one.
    if (!s.plan.length || s.analysis?.topic !== a.topic) patch.plan = makePlan(a, s.brief.answers.length, s.brief);
    if (s.book) patch.book = { ...s.book, title: finalTitle, author: s.author };
    setState(patch);
    go('outline');
  }

  return (
    <main className="screen title-screen" id="main">
      <h1 className="h1">Pick a title</h1>
      <p className="lede">You can change it later.</p>

      <div className={`title-rows phase-${phase}`} role="radiogroup" aria-label="Title options" aria-busy={phase !== 'idle'}>
        {opts.map((o, i) => (
          <label key={o.title} className={`title-row deal ${title === o.title ? 'is-selected' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            <input type="radio" name="title" checked={title === o.title} onChange={() => setState({ title: o.title })} />
            <span className="radio-dot" aria-hidden="true" />
            <span className="title-text">
              <span className="title-name">{o.title}</span>
              <span className="title-why">{o.why}</span>
            </span>
          </label>
        ))}
        <label className={`title-row custom ${isCustom ? 'is-selected' : ''}`}>
          <input type="radio" name="title" checked={isCustom} onChange={() => setState({ title: '__custom__' })} />
          <span className="radio-dot" aria-hidden="true" />
          <span className="title-text">
            <span className="title-why">Write your own</span>
          </span>
        </label>
        {isCustom && (
          <div className="custom-field">
            <label htmlFor="custom-title" className="sr-only">
              Your title
            </label>
            <input id="custom-title" className="input input-lg" autoFocus placeholder="Type your title" value={custom} maxLength={70} onChange={(e) => setState({ customTitle: e.target.value })} />
          </div>
        )}
      </div>
      <Button variant="secondary" size="sm" icon="shuffle" onClick={shuffle} className={`more-ideas ${phase !== 'idle' ? 'is-shuffling' : ''}`}>
        More ideas
      </Button>

      <StepActions onBack={() => go(brief.skipped.length ? 'questions' : 'start')}>
        <Button size="lg" onClick={next} disabled={!finalTitle}>
          Continue
        </Button>
      </StepActions>
    </main>
  );
}
