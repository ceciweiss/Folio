import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, Callout, Checkbox, IconButton, OptionCard, StepActions } from '../components/ui';
import { PageView, paginate, type Paged } from '../lib/pages';
import { bookAttrs } from '../components/BookView';
import { exportEpub, exportPdf } from '../lib/export';
import { getState, go, setState, useStore } from '../store';

export function Export() {
  const book = useStore((s) => s.book)!;
  const settings = useStore((s) => s.exportSettings);
  const [paged, setPaged] = useState<Paged | null>(null);
  const [spread, setSpread] = useState(0);
  const [busy, setBusy] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    paginate(book, settings).then((p) => alive && setPaged(p));
    return () => {
      alive = false;
    };
  }, [book, settings.includeCover, settings.aboutPage]); // eslint-disable-line react-hooks/exhaustive-deps

  const pages = paged?.pages ?? [];
  // Spread 0 = first page alone (like a real book), then pairs.
  const spreads: number[][] = pages.length ? [[0], ...Array.from({ length: Math.ceil((pages.length - 1) / 2) }, (_, i) => [1 + i * 2, 2 + i * 2].filter((n) => n < pages.length))] : [];
  const cur = spreads[Math.min(spread, spreads.length - 1)] ?? [];

  const set = (p: Partial<typeof settings>) => setState((s) => ({ exportSettings: { ...s.exportSettings, ...p } }));

  async function run() {
    setError(false);
    setBusy({ done: 0, total: pages.length || 1 });
    try {
      const s = getState();
      if (s.sim.export) {
        await new Promise((r) => setTimeout(r, 1600));
        setState({ sim: { ...s.sim, export: false } });
        throw new Error('simulated');
      }
      const fn = settings.format === 'pdf' ? exportPdf : exportEpub;
      await fn(book, settings, (done, total) => setBusy({ done, total }));
      setState({ exportedAt: Date.now() });
      go('share');
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="screen export" id="main">
      <section className="ex-main">
        <h1 className="h1">Preview and export</h1>
        <p className="lede">{pages.length ? `${pages.length} pages, ` : ''}exactly as readers will see them.</p>

        <div className="preview book" {...bookAttrs(book)}>
          {!paged ? (
            <div className="preview-loading">
              <span className="btn-spinner" /> Laying out pages…
            </div>
          ) : (
            <div className={`preview-spread ${cur.length === 1 ? 'single' : ''}`}>
              {cur.map((i) => (
                <div className="preview-page" key={i}>
                  <PageView book={book} spec={pages[i]} n={i + 1} paged={paged} />
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="pager">
          <IconButton icon="arrow-left" label="Previous pages" variant="secondary" disabled={spread === 0} onClick={() => setSpread((s) => s - 1)} />
          <span className="mono muted">{cur.length ? `Page${cur.length > 1 ? 's' : ''} ${cur.map((i) => i + 1).join('–')} of ${pages.length}` : '—'}</span>
          <IconButton icon="arrow-right" label="Next pages" variant="secondary" disabled={spread >= spreads.length - 1} onClick={() => setSpread((s) => s + 1)} />
        </div>
      </section>

      <aside className="ex-side">
        <div className="card">
          <p className="card-title">Format</p>
          <div className="option-col">
            <OptionCard name="format" selected={settings.format === 'pdf'} onSelect={() => set({ format: 'pdf' })} title="PDF" text="Looks the same everywhere. Best to share and print." />
            <OptionCard name="format" selected={settings.format === 'epub'} onSelect={() => set({ format: 'epub' })} title="EPUB" text="Text adapts to e-readers and phones." />
          </div>
          <Checkbox checked={settings.includeCover} onChange={(v) => set({ includeCover: v })} label="Include cover" />
          <Checkbox checked={settings.aboutPage} onChange={(v) => set({ aboutPage: v })} label="Add an “About me · Join my circle” page" />

          {error && (
            <Callout
              tone="error"
              title="Export didn’t finish"
              actions={
                <>
                  <Button size="sm" icon="refresh" onClick={run}>
                    Try again
                  </Button>
                  {settings.format === 'pdf' && (
                    <Button size="sm" variant="secondary" onClick={() => { set({ format: 'epub' }); }}>
                      Switch to EPUB
                    </Button>
                  )}
                </>
              }
            >
              Your book and settings are safe.
            </Callout>
          )}

        </div>
      </aside>
      <StepActions onBack={() => go('editor')}>
        <Button size="lg" loading={!!busy} onClick={run} disabled={!paged || !!busy}>
          {busy ? (busy.done ? `Preparing page ${busy.done} of ${busy.total}…` : 'Preparing your book…') : `Export ${settings.format.toUpperCase()}`}
        </Button>
      </StepActions>
    </main>
  );
}
