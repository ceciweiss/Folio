import { Fragment, useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, Callout, Checkbox, Chip, StepActions } from '../components/ui';
import { CoverArt } from '../components/CoverArt';
import { commit, getState, go, setState, toast, useStore } from '../store';
import type { CoverLayout, CoverLook, CoverState, Palette } from '../types';
import { readCoverAsk } from '../content/coverAsk';
import { readImage } from '../content/pageTemplates';
import { BODY_FONTS, DISPLAY_FONTS, ILLUS, PALETTES as PAL6, STYLE_LIBRARY, customStyle, suggestStyles, type BodyFont, type BookStyle, type DisplayFont, type IllusStyle } from '../content/styles';

const VARIANTS: Array<{ key: Palette; i: number }> = [
  { key: 'night', i: 0 },
  { key: 'cream', i: 1 },
  { key: 'kraft', i: 2 },
  { key: 'aqua', i: 3 },
];

const LAYOUTS: Array<{ key: CoverLayout; label: string }> = [
  { key: 'top', label: 'Image top' },
  { key: 'bottom', label: 'Image bottom' },
  { key: 'full', label: 'Full image' },
  { key: 'arch', label: 'Arch' },
  { key: 'type', label: 'Type only' },
];

const REQUESTS = ['More mystical', 'Bigger title', 'More stars', 'Woodcut style'];

const sameLook = (a: CoverLook, b: CoverLook) =>
  a.layout === b.layout && a.palette === b.palette && a.seed === b.seed && (a.photo?.id ?? null) === (b.photo?.id ?? null) && !!a.photo?.tint === !!b.photo?.tint && JSON.stringify(a.tweaks ?? {}) === JSON.stringify(b.tweaks ?? {});

/** A theme made on the spot: one palette, one title face, one text face, one illustration technique. */
function generatedTheme(base: BookStyle, round: number): BookStyle {
  const r = (n: number, k: number) => (round * 7 + k * 13 + 3) % n;
  const faces = Object.keys(DISPLAY_FONTS) as DisplayFont[];
  const bodies = Object.keys(BODY_FONTS) as BodyFont[];
  const techs: IllusStyle[] = ['line', 'woodcut', 'stamp', 'shapes'];
  let palette = PAL6[r(PAL6.length, 1)];
  if (palette.name === base.palette.name) palette = PAL6[(r(PAL6.length, 1) + 1) % PAL6.length];
  const st = customStyle(base, { palette, display: faces[r(faces.length, 2)], body: bodies[r(bodies.length, 3)], illus: techs[r(techs.length, 4)] });
  return { ...st, id: `gen-${round}`, name: `${palette.name} · ${DISPLAY_FONTS[st.display].name}` };
}

export function Cover() {
  const book = useStore((s) => s.book)!;
  const next = useStore((s) => s.coverNext);
  const assets = useStore((s) => s.assets);
  const analysis = useStore((s) => s.analysis);
  const brief = useStore((s) => s.brief);

  const [draft, setDraft] = useState<CoverState>(() => ({ ...book.cover, layout: book.cover.layout ?? 'top' }));
  const [style, setStyle] = useState<BookStyle>(book.style ?? STYLE_LIBRARY[0]);
  const [generated, setGenerated] = useState<BookStyle[]>(book.style?.id.startsWith('gen-') ? [book.style] : []);
  const [busy, setBusy] = useState<null | 'art' | 'ask' | 'photo'>(null);
  const [error, setError] = useState<null | 'art' | 'photo'>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [keep, setKeep] = useState({ title: true, art: true, colours: false });
  const [ask, setAsk] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Themes ranked by the brief's mood, as in the Design panel; generated ones first.
  const themes = useMemo(() => {
    const ranked: BookStyle[] = [];
    if (analysis) for (let k = 0; k < 4; k++) suggestStyles(analysis, brief, k).forEach(({ style: s }) => !ranked.some((x) => x.id === s.id) && ranked.push(s));
    STYLE_LIBRARY.forEach((s) => !ranked.some((x) => x.id === s.id) && ranked.push(s));
    const extra = style.custom && !style.id.startsWith('gen-') ? [style] : [];
    return [...generated, ...extra, ...ranked];
  }, [analysis, brief, generated, style]);

  const photoSrc = draft.photo ? assets[draft.photo.id] : undefined;
  const dirty = !sameLook(draft, book.cover) || draft.concept !== book.cover.concept || style.id !== book.style?.id || (style.custom && style !== book.style);
  const current = draft.versions.length > 1 ? draft.versions.find((v) => sameLook(v, draft) && (v.style?.id ?? style.id) === style.id) : undefined;

  const look = (d: CoverLook, st = style, w = 340, cls?: string) => (
    <CoverArt
      title={book.title}
      subtitle={w > 100 ? book.subtitle : undefined}
      author={w > 100 ? book.author : undefined}
      theme={book.theme}
      concept={d.concept}
      layout={d.layout ?? 'top'}
      palette={d.palette}
      seed={d.seed}
      tweaks={d.tweaks}
      photo={d.photo ? assets[d.photo.id] : undefined}
      tint={d.photo?.tint}
      width={w}
      bookStyle={st}
      className={cls}
    />
  );

  function pushVersion(patch: Partial<CoverLook>, what: string, st = style) {
    setDraft((d) => {
      const n = { ...d, ...patch };
      const id = `v${d.versions.length + 1}`;
      return { ...n, versions: [...d.versions, { id, concept: n.concept, palette: n.palette, seed: n.seed, tweaks: n.tweaks, layout: n.layout, photo: n.photo, style: st, label: `${id} · ${what}` }] };
    });
  }

  /** Simulated drawing time, and the reviewer's "fail the next cover version" switch. */
  function work(kind: 'art' | 'ask', done: () => void) {
    setError(null);
    setBusy(kind);
    window.setTimeout(() => {
      setBusy(null);
      const s = getState();
      if (s.sim.cover) {
        setState({ sim: { ...s.sim, cover: false } });
        setError('art');
        return;
      }
      done();
    }, 1300);
  }

  const newIllustration = () => work('art', () => pushVersion({ seed: draft.seed + 7, photo: draft.photo ? null : draft.photo }, 'New illustration'));

  async function upload(f: File | undefined) {
    if (!f) return;
    setError(null);
    if (!/^image\//.test(f.type) || f.size > 15 * 1024 * 1024) {
      setError('photo');
      return;
    }
    setBusy('photo');
    try {
      const src = await readImage(f, 1400);
      const id = `photo-${Date.now().toString(36)}`;
      setState((s) => ({ assets: { ...s.assets, [id]: src } }));
      pushVersion({ photo: { id, tint: false }, layout: draft.layout === 'type' ? 'top' : draft.layout }, 'Your photo');
    } catch {
      setError('photo');
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function shuffleLayout() {
    const opts = LAYOUTS.filter((l) => l.key !== draft.layout && l.key !== 'type');
    const l = opts[(draft.seed + draft.versions.length) % opts.length].key;
    setDraft((d) => ({ ...d, layout: l, seed: d.photo ? d.seed : d.seed + 7 }));
  }

  function generateTheme() {
    const st = generatedTheme(style.custom ? STYLE_LIBRARY[0] : style, generated.length + draft.versions.length);
    setGenerated((g) => [st, ...g].slice(0, 3));
    setStyle(st);
    pushVersion({}, `Theme · ${st.name}`, st);
  }

  function changeOneThing() {
    const read = readCoverAsk(ask, draft);
    if (read) setKeep((k) => ({ ...k, ...Object.fromEntries(read.touches.map((t) => [t, false])) }));
    work('ask', () => {
      let patch: Partial<CoverLook>;
      let what: string;
      if (read) {
        patch = { layout: read.layout ?? draft.layout, palette: read.palette ?? draft.palette, tweaks: read.tweaks };
        if (read.tweaks.illus && !read.layout) patch.seed = draft.seed;
        what = read.changed.slice(0, 2).join(', ') + (read.changed.length > 2 ? ` +${read.changed.length - 2}` : '');
      } else if (!keep.colours) {
        const i = VARIANTS.findIndex((v) => v.key === draft.palette);
        patch = { palette: VARIANTS[(i + 1) % VARIANTS.length].key };
        what = 'New colours';
      } else if (!keep.art) {
        patch = { seed: draft.seed + 7 };
        what = 'New illustration';
      } else if (!keep.title) {
        const faces: DisplayFont[] = ['cormorant', 'syne', 'archivo', 'instrument'];
        const curF = draft.tweaks?.display ?? style.display;
        patch = { tweaks: { ...(draft.tweaks ?? {}), display: faces[(faces.indexOf(curF) + 1) % faces.length], italic: false } };
        what = 'New title lettering';
      } else {
        patch = { seed: draft.seed + 7 };
        what = 'New arrangement';
      }
      pushVersion(patch, what);
      setAsk('');
    });
  }

  function useCover() {
    if (dirty) {
      commit({ ...book, cover: draft, style });
      toast('Cover updated', true);
    }
    setState((s) => ({ firstLook: { ...s.firstLook, cover: true } }));
    // Opened from the draft's main CTA → move on to preview; opened on the side → back to the draft.
    go(next);
  }

  const previewKey = `${draft.layout}-${draft.palette}-${draft.seed}-${draft.photo?.id}-${draft.photo?.tint}-${style.id}-${JSON.stringify(draft.tweaks ?? {})}`;

  return (
    <main className="screen cover-screen cv2" id="main">
      <header className="cv2-head">
        <h1 className="h1">Your cover</h1>
      </header>

      <section className="cv2-panel card" aria-label="Cover settings">
        <div className="cv2-group">
          <p className="field-label">Image</p>
          <div className="cv2-row">
            <Button variant="secondary" size="sm" icon="shuffle" loading={busy === 'art'} onClick={newIllustration} className="more-ideas">
              {busy === 'art' ? 'Drawing…' : 'New illustration'}
            </Button>
            <Button variant="secondary" size="sm" icon="image" loading={busy === 'photo'} onClick={() => fileRef.current?.click()}>
              Upload photo
            </Button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </div>
          {draft.photo && (
            <div className="cv2-photo">
              <Checkbox checked={draft.photo.tint} onChange={(v) => setDraft((d) => ({ ...d, photo: d.photo ? { ...d.photo, tint: v } : d.photo }))} label="Match the theme colours" />
              <button className="link-btn" onClick={() => setDraft((d) => ({ ...d, photo: null }))}>
                Use the illustration
              </button>
            </div>
          )}
          {error === 'photo' && (
            <Callout tone="error" title="We couldn’t use that file">
              Try a JPG or PNG under 15 MB. Your cover is unchanged.
            </Callout>
          )}
          {error === 'art' && (
            <Callout tone="error" title="We couldn’t make that version" actions={<Button size="sm" variant="secondary" icon="refresh" onClick={busy ? undefined : ask ? changeOneThing : newIllustration}>Try again</Button>}>
              Your current cover is unchanged.
            </Callout>
          )}
        </div>

        <div className="cv2-group">
          <div className="cv2-label-row">
            <p className="field-label">Layout</p>
            <button className="link-btn cv2-shuffle" onClick={shuffleLayout}>
              <Icon name="shuffle" size={14} /> Shuffle
            </button>
          </div>
          <div className="cv2-chips" role="radiogroup" aria-label="Layout">
            {LAYOUTS.map((l) => (
              <Chip key={l.key} role="radio" aria-checked={draft.layout === l.key} selected={draft.layout === l.key} onClick={() => setDraft((d) => ({ ...d, layout: l.key }))}>
                {l.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="cv2-group">
          <p className="field-label">Colours</p>
          <div className="cv2-chips" role="radiogroup" aria-label="Colours">
            {VARIANTS.map((v) => {
              const c = style.covers[v.i];
              return (
                <Chip key={v.key} role="radio" aria-checked={draft.palette === v.key} selected={draft.palette === v.key} onClick={() => setDraft((d) => ({ ...d, palette: v.key }))}>
                  <span className="pal" style={{ background: c.bg, boxShadow: `inset 0 0 0 3px ${c.bg}, inset 0 0 0 9px ${c.second}` }} aria-hidden="true" /> {c.name}
                </Chip>
              );
            })}
          </div>
        </div>

        <div className="cv2-group cv2-more">
          <button className={`dp-custom-toggle ${moreOpen ? 'is-open' : ''}`} onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen}>
            <span className="dp-t-name">Change one thing</span>
            <Icon name="chevron-down" size={16} />
          </button>
          {moreOpen && (
            <div className="cv2-ask">
              <p className="caption">Keep</p>
              <div className="keep">
                <Checkbox checked={keep.title} onChange={(v) => setKeep((k) => ({ ...k, title: v }))} label="Title lettering" />
                <Checkbox checked={keep.art} onChange={(v) => setKeep((k) => ({ ...k, art: v }))} label="Image and layout" />
                <Checkbox checked={keep.colours} onChange={(v) => setKeep((k) => ({ ...k, colours: v }))} label="Colours" />
              </div>
              <label htmlFor="cover-ask" className="sr-only">
                What should change?
              </label>
              <input id="cover-ask" className="input" placeholder="What should change? e.g. bigger title" value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && changeOneThing()} />
              <div className="q-chips">
                {REQUESTS.map((r) => (
                  <button key={r} className="chip chip-sm" onClick={() => setAsk(r)}>
                    {r}
                  </button>
                ))}
              </div>
              <Button variant="secondary" icon="shuffle" loading={busy === 'ask'} onClick={changeOneThing} className="w-full">
                {busy === 'ask' ? 'Drawing…' : 'Make a new version'}
              </Button>
            </div>
          )}
        </div>
      </section>

      <section className="cv2-stage" aria-label="Cover preview">
        <div className="cv-preview">
          <Fragment key={previewKey}>{look(draft, style, 340, busy ? 'is-busy' : 'riso-print')}</Fragment>
          {current && current.id !== 'v1' && !busy && <p className="cv-what">{current.label}</p>}
        </div>
        {draft.versions.length > 1 && (
          <div className="version-row cv2-versions" aria-label="Versions">
            {draft.versions.map((v) => (
              <button
                key={v.id}
                className={`version ${current?.id === v.id ? 'is-selected' : ''}`}
                onClick={() => {
                  setDraft((d) => ({ ...d, concept: v.concept, palette: v.palette, seed: v.seed, tweaks: v.tweaks, layout: v.layout, photo: v.photo }));
                  if (v.style) setStyle(v.style);
                }}
                title={v.label}
              >
                {look(v, v.style ?? style, 44)}
                <span className="mono">{v.id}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="cv2-panel card cv2-themes" aria-label="Theme">
        <div className="cv2-label-row">
          <p className="field-label">Theme</p>
          <Button variant="secondary" size="sm" icon="shuffle" onClick={generateTheme} className="more-ideas">
            Generate
          </Button>
        </div>
        <div className="cv2-theme-grid" role="radiogroup" aria-label="Themes">
          {themes.map((st) => {
            const c = st.covers[0];
            const on = st.id === style.id;
            return (
              <button key={st.id} role="radio" aria-checked={on} className={`cv2-theme ${on ? 'is-on' : ''}`} onClick={() => setStyle(st)} title={`${DISPLAY_FONTS[st.display].name} · ${ILLUS[st.illus]}`}>
                <span className="cv2-theme-sw" style={{ background: c.bg, color: c.ink }}>
                  <span style={{ fontFamily: DISPLAY_FONTS[st.display].stack, fontStyle: st.displayItalic ? 'italic' : 'normal', fontWeight: st.display === 'syne' ? 700 : 400 }}>Aa</span>
                  <span className="cv2-theme-bar" style={{ background: c.second }} />
                </span>
                <span className="cv2-theme-name">{st.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      <StepActions onBack={() => go('editor')} backLabel="Back to draft">
        <Button size="lg" onClick={useCover}>
          {next === 'export' ? 'Continue' : dirty ? 'Use this cover' : 'Keep this cover'}
        </Button>
      </StepActions>
    </main>
  );
}
