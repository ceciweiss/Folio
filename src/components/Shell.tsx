import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { STEPS, go, resetAll, runToastUndo, setState, stepIndex, useStore } from '../store';
import type { Route, Sim } from '../types';
import { synthesize } from '../content/digest';
import { SAMPLE_AUTHOR, SAMPLE_NOTES, SAMPLE_NOTES_NAME, SAMPLE_PROMPT } from '../content/sample';

function loadTarotExample() {
  const headings = Array.from(SAMPLE_NOTES.matchAll(/^#{1,3}\s+(.+)$/gm)).map((m) => m[1]);
  const pages = Math.max(1, Math.round(SAMPLE_NOTES.split(/\s+/).length / 350));
  const digest = synthesize({ text: SAMPLE_NOTES, headings, pages, pagesRead: pages });
  resetAll();
  setState({
    brief: { prompt: SAMPLE_PROMPT, file: { name: SAMPLE_NOTES_NAME, size: SAMPLE_NOTES.length, words: digest.words, pages, text: SAMPLE_NOTES, digest }, involvement: 'reorganize', answers: {}, skipped: [] },
    author: SAMPLE_AUTHOR,
  });
  go('start');
}

export function TopBar({ route }: { route: Route }) {
  const reached = useStore((s) => s.reached);
  const hasBook = useStore((s) => !!s.book);
  const theme = useStore((s) => s.theme);
  const cur = stepIndex(route);

  const target = (i: number): Route | null => {
    const k = STEPS[i].key;
    if (k === 'idea') return 'start';
    if (k === 'draft') return hasBook ? 'editor' : null;
    if (k === 'cover') return hasBook ? 'cover' : null;
    return STEPS[i].routes[0];
  };

  return (
    <header className="topbar">
      <button className="logo" onClick={() => go('welcome')} aria-label="Folio — home">
        Folio
      </button>
      <nav aria-label="Book progress">
        <ol className="stepper">
          {STEPS.map((s, i) => {
            const done = i !== cur && (i < cur || (hasBook && i <= reached));
            const t = target(i);
            const can = !!t && (i <= reached || hasBook) && i !== cur;
            return (
              <li key={s.key}>
                <button
                  className={`step ${i === cur ? 'is-current' : done ? 'is-done' : ''}`}
                  aria-current={i === cur ? 'step' : undefined}
                  disabled={!can}
                  onClick={() => t && go(t)}
                >
                  {done && i !== cur && <Icon name="check" size={13} stroke={2.4} />}
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className="topbar-right">
        {(route === 'editor' || route === 'cover') && <SaveStatus />}
        <button
          className="icon-btn icon-btn-ghost icon-btn-md"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          onClick={() => setState({ theme: theme === 'dark' ? 'light' : 'dark' })}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        <span className="avatar" aria-hidden="true">
          L
        </span>
      </div>
    </header>
  );
}

export function SaveStatus() {
  const st = useStore((s) => s.saveState);
  return (
    <span className={`save save-${st}`} role="status" aria-live="polite">
      {st === 'saving' ? (
        <>
          <span className="btn-spinner" aria-hidden="true" /> Saving…
        </>
      ) : st === 'error' ? (
        <>
          <Icon name="alert" size={14} /> Not saved
        </>
      ) : (
        <>
          <Icon name="check" size={14} stroke={2.4} /> Saved
        </>
      )}
    </span>
  );
}

export function Toast() {
  const t = useStore((s) => s.toast);
  if (!t) return null;
  return (
    <div className="toast" role="status" key={t.id}>
      <Icon name="check" size={16} stroke={2.2} />
      <span>{t.text}</span>
      {t.undo && (
        <button className="toast-action" onClick={runToastUndo}>
          Undo
        </button>
      )}
    </div>
  );
}

const LAB: Array<{ key: keyof Sim; label: string; where: string }> = [
  { key: 'upload', label: 'Upload fails', where: 'Start · attach a file' },
  { key: 'generation', label: 'Writing stops halfway', where: 'Draft · at chapter 4' },
  { key: 'save', label: 'Saving fails', where: 'Editor · next change' },
  { key: 'cover', label: 'Cover version fails', where: 'Cover · make a new version' },
  { key: 'export', label: 'Export fails', where: 'Preview · export' },
];

/** Reviewer tool: makes each failure state reachable on demand. Each switch fires once. */
export function FailureLab() {
  const [open, setOpen] = useState(false);
  const sim = useStore((s) => s.sim);
  const ref = useRef<HTMLDivElement>(null);
  const active = Object.values(sim).filter(Boolean).length;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div className="lab" ref={ref}>
      {open && (
        <div className="lab-panel" role="dialog" aria-label="Test failures">
          <p className="overline">For reviewers</p>
          <button
            className="lab-example"
            onClick={() => {
              loadTarotExample();
              setOpen(false);
            }}
          >
            <span>
              <span className="switch-label">Load the tarot example</span>
              <span className="switch-where">Lu’s idea + her notes file, read and summarized</span>
            </span>
            <Icon name="arrow-right" size={16} />
          </button>
          <p className="lab-title">Test failure states</p>
          <p className="lab-text">Each switch fails the next attempt once. For unclear input, type only “tarot” in step 1.</p>
          <ul>
            {LAB.map((l) => (
              <li key={l.key}>
                <label className="switch-row">
                  <span>
                    <span className="switch-label">{l.label}</span>
                    <span className="switch-where">{l.where}</span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={sim[l.key]}
                    onChange={(e) => setState((s) => ({ sim: { ...s.sim, [l.key]: e.target.checked } }))}
                  />
                  <span className="switch" aria-hidden="true" />
                </label>
              </li>
            ))}
          </ul>
          <button
            className="lab-reset"
            onClick={() => {
              resetAll();
              setOpen(false);
              go('start');
            }}
          >
            <Icon name="refresh" size={14} /> Start over with an empty project
          </button>
        </div>
      )}
      <button className={`lab-btn ${active ? 'is-active' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Icon name="flask" size={16} />
        Test failures{active ? ` · ${active} on` : ''}
      </button>
    </div>
  );
}
