import { useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, Callout, IconButton, StepActions } from '../components/ui';
import { uid } from '../content/books';
import { go, setState, toast, useStore } from '../store';
import type { PlanItem } from '../types';
import { LENGTH_MIN } from './Questions';

export function Outline() {
  const plan = useStore((s) => s.plan);
  const a = useStore((s) => s.analysis);
  const brief = useStore((s) => s.brief);
  const title = useStore((s) => (s.title === '__custom__' ? s.customTitle : s.title));
  const hasBook = useStore((s) => !!s.book);
  const [editing, setEditing] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [warn, setWarn] = useState(false);

  const setPlan = (p: PlanItem[]) => setState({ plan: p });

  function move(i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= plan.length) return;
    const p = [...plan];
    [p[i], p[j]] = [p[j], p[i]];
    setPlan(p);
  }

  function remove(i: number) {
    if (plan.length <= 3) {
      setWarn(true);
      return;
    }
    const before = plan;
    setPlan(plan.filter((_, k) => k !== i));
    toast(`Removed “${plan[i].title}”`, () => setState({ plan: before }));
  }

  function add() {
    const item = { id: uid('c'), title: '', summary: '' };
    setPlan([...plan, item]);
    setEditing(item.id);
  }

  function write() {
    setState({ book: null, past: [], future: [], chat: [], current: 0, firstLook: { cover: false, plan: false, chapter: false, dismissed: false }, exportedAt: null });
    go('generating');
  }

  const minutes = brief.answers.length ? LENGTH_MIN[brief.answers.length] : Math.max(10, Math.round(plan.length * 3.5));
  const tone = brief.answers.tone ?? a?.tone ?? 'Warm & practical';
  const format = brief.answers.length === 'quick' ? 'Quick read' : brief.answers.length === 'deep' ? 'In-depth guide' : 'Short guide';

  return (
    <main className="screen outline" id="main">
        <h1 className="h1">Here’s the plan</h1>
        <p className="lede">Rename, reorder or remove chapters before we write.</p>

        {warn && (
          <Callout tone="safeguard" title="Keep at least 3 chapters">
            Rename one instead.
          </Callout>
        )}

        <ol className="plan">
          {plan.map((c, i) => (
            <li
              key={c.id}
              className={`plan-row ${dragId === c.id ? 'is-dragging' : ''}`}
              draggable={editing !== c.id}
              onDragStart={() => setDragId(c.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => {
                e.preventDefault();
                if (!dragId || dragId === c.id) return;
                const from = plan.findIndex((p) => p.id === dragId);
                const p = [...plan];
                const [m] = p.splice(from, 1);
                p.splice(i, 0, m);
                setPlan(p);
              }}
            >
              <span className="mono muted plan-n">{String(i + 1).padStart(2, '0')}</span>
              {editing === c.id ? (
                <form
                  className="plan-edit"
                  onSubmit={(e) => {
                    e.preventDefault();
                    // An empty new chapter is removed; a title is the only thing we need.
                    if (!c.title.trim()) setPlan(plan.filter((p) => p.id !== c.id));
                    setEditing(null);
                  }}
                >
                  <input className="input" autoFocus aria-label="Chapter title" placeholder="Chapter title" value={c.title} onChange={(e) => setPlan(plan.map((p) => (p.id === c.id ? { ...p, title: e.target.value } : p)))} />
                  <input className="input input-sm" aria-label="What the chapter covers" placeholder="What’s it about? Optional" value={c.summary} onChange={(e) => setPlan(plan.map((p) => (p.id === c.id ? { ...p, summary: e.target.value } : p)))} />
                  <Button size="sm" type="submit" icon="check">
                    Done
                  </Button>
                </form>
              ) : (
                <div className="plan-text" onDoubleClick={() => setEditing(c.id)}>
                  <p className="plan-title">{c.title}</p>
                  <p className="plan-sum">{c.summary}</p>
                </div>
              )}
              {editing !== c.id && (
                <div className="plan-actions">
                  <IconButton icon="pencil" size="sm" label={`Rename “${c.title}”`} onClick={() => setEditing(c.id)} />
                  <IconButton icon="trash" size="sm" label={`Remove “${c.title}”`} onClick={() => remove(i)} />
                  <button
                    className="grip"
                    aria-label={`Reorder “${c.title}”. Drag, or use the arrow keys.`}
                    title="Drag to reorder"
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        move(i, e.key === 'ArrowUp' ? -1 : 1);
                      }
                    }}
                  >
                    <Icon name="grip" size={18} stroke={2.6} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
        <Button variant="secondary" size="sm" icon="plus" onClick={add}>
          Add chapter
        </Button>

        <StepActions onBack={() => go('title')}>
          <Button size="lg" onClick={write}>
            {hasBook ? 'Rewrite my book' : 'Write my book'}
          </Button>
        </StepActions>
    </main>
  );
}
