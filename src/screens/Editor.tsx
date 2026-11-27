import type * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

let savedView: 'one' | 'two' | 'grid' = 'one';
let savedTab: 'write' | 'design' = 'write';
import { Icon } from '../components/Icon';
import { Button, Callout, IconButton, SourceTagEl } from '../components/ui';
import { BlockView, BookCover, BookCtx, OpenerView, bookAttrs } from '../components/BookView';
import { PAGE_TEMPLATES, readImage, templateBlocks, type PageTemplate } from '../content/pageTemplates';
import { MotifSvg } from '../components/CoverArt';
import { BODY_FONTS, DISPLAY_FONTS, ILLUS, PALETTES, STYLE_LIBRARY, customStyle, suggestStyles, type BodyFont, type BookStyle, type DisplayFont, type IllusStyle } from '../content/styles';
import { PAGE_H, PAGE_W, PageView, paginate, type PageSpec, type Paged } from '../lib/pages';
import { analyze } from '../content/analyze';
import { anotherVersion, runAssistant, shorten, simplify, warmer } from '../content/assistant';
import { uid, wordsIn } from '../content/books';
import { commit, getState, go, redo, setState, simulateSave, toast, undo, useStore } from '../store';
import type { Analysis, Block, Book, Brief, ChatMsg, Layout, Template } from '../types';

const TEMPLATES: Array<{ key: Template; label: string }> = [
  { key: 'pen', label: 'Pen' },
  { key: 'riso', label: 'Riso' },
  { key: 'kraft', label: 'Kraft' },
];
const VIEWS: Array<{ key: 'one' | 'two' | 'grid'; label: string; icon: string }> = [
  { key: 'one', label: 'One page', icon: 'page1' },
  { key: 'two', label: 'Two columns', icon: 'page2' },
  { key: 'grid', label: 'Grid', icon: 'grid' },
];

const LAYOUTS: Array<{ key: Layout; label: string; icon: string }> = [
  { key: 'classic', label: 'Classic', icon: 'layout' },
  { key: 'airy', label: 'Airy', icon: 'type' },
  { key: 'quote', label: 'Quote-led', icon: 'quote' },
];

const SOURCE_HINT: Record<string, string> = {
  'Your words': 'Your text, as written.',
  'From your notes': 'Built from your notes.',
  Mixed: 'Your notes, plus a practice we added.',
  Expanded: 'Your idea, developed. Check it sounds like you.',
  New: 'New, not from your notes. Read it once.',
  'To fill': 'Waiting for your words.',
  'AI draft': 'Drafted from your idea. Read it once.',
};

function editBlock(book: Book, ci: number, blockId: string, fn: (b: Block) => Block): Book {
  return { ...book, chapters: book.chapters.map((c, i) => (i === ci ? { ...c, blocks: c.blocks.map((b) => (b.id === blockId ? fn(b) : b)) } : c)) };
}

function transformBlock(b: Block, fn: (t: string, i: number) => string): Block {
  if (b.type === 'list' || b.type === 'steps') return { ...b, items: b.items.map((t, i) => fn(t, i)) };
  if ('text' in b) return { ...b, text: fn(b.text, 0) } as Block;
  return b;
}

export function Editor() {
  const book = useStore((s) => s.book)!;
  const current = useStore((s) => Math.min(s.current, (s.book?.chapters.length ?? 1) - 1));
  const chat = useStore((s) => s.chat);
  const firstLook = useStore((s) => s.firstLook);
  const saveState = useStore((s) => s.saveState);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const brief = useStore((s) => s.brief);
  const analysis = useMemo(() => getState().analysis ?? analyze(brief), [brief]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState<string | null>(null);
  const [sel, setSel] = useState<{ x: number; y: number; b: number; blockId: string; text: string } | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ scope: 'block' | 'page'; blockId?: string; quote?: string; x: number; y: number; below?: boolean } | null>(null);
  const [askText, setAskText] = useState('');
  const [askHint, setAskHint] = useState(false);
  const pagesRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [view, setViewState] = useState<'one' | 'two' | 'grid'>(() => savedView);
  const setView = (v: 'one' | 'two' | 'grid') => { savedView = v; setViewState(v); };
  const [canvasW, setCanvasW] = useState(760);
  const [paged, setPaged] = useState<Paged | null>(null);
  const [flashCh, setFlashCh] = useState<number | null>(null);
  const [picker, setPicker] = useState<number | null>(null);
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  const [tab, setTabState] = useState<'write' | 'design'>(() => savedTab);
  const setTab = (t: 'write' | 'design') => { savedTab = t; setTabState(t); };
  const chatEnd = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const ch = book.chapters[current];

  // Real ebook pages, re-laid out whenever the book changes.
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => paginate(book, { includeCover: true, aboutPage: false }).then((p) => alive && setPaged(p)), paged ? 150 : 0);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [book]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setCanvasW(Math.max(320, e.contentRect.width - 64)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // After adding a page, bring it into view once the pages are laid out again.
  useEffect(() => {
    if (!scrollTo || !paged) return;
    const t = window.setTimeout(() => {
      let el: Element | null = null;
      if (scrollTo.startsWith('block:')) {
        const id = scrollTo.slice(6);
        const idx = paged.pages.findIndex((sp) => sp.kind === 'body' && sp.blocks.some((b) => b.id === id));
        el = idx >= 0 ? document.querySelectorAll('.ed-page')[idx] ?? null : null;
      } else el = document.getElementById(scrollTo);
      // The new page may not be laid out yet (pagination runs a beat later): wait for it.
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('is-new');
      window.setTimeout(() => (el?.querySelector('.is-editable') as HTMLElement | null)?.focus({ preventScroll: true }), 450);
      setScrollTo(null);
    }, 80);
    return () => window.clearTimeout(t);
  }, [paged, scrollTo]);

  // The chapter list follows the scroll.
  useEffect(() => {
    const root = canvasRef.current;
    if (!root || !paged) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top)[0];
        const ci = vis ? Number((vis.target as HTMLElement).dataset.ch) : -1;
        if (ci >= 0 && ci !== getState().current) setState({ current: ci });
      },
      { root, rootMargin: '-30% 0px -60% 0px' },
    );
    root.querySelectorAll('.ed-page').forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, [paged, view]);

  // Welcome message, once.
  useEffect(() => {
    if (getState().chat.length === 0) {
      setState({
        chat: [
          {
            id: uid('m'),
            from: 'ai',
            text: 'Tell me what to change — the words or the design. You can also select any text on a page.',
            chips: ['Another version of this chapter', 'Make it warmer', 'Add a journal prompt to each chapter'],
          },
        ],
      });
    }
  }, []);

  // First-look checklist: reading a chapter for a few seconds counts.
  useEffect(() => {
    if (firstLook.chapter) return;
    const t = window.setTimeout(() => setState((s) => ({ firstLook: { ...s.firstLook, chapter: true } })), 4000);
    return () => window.clearTimeout(t);
  }, [current, firstLook.chapter]);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [chat.length, thinking]);

  // Selection toolbar
  useEffect(() => {
    const onSel = () => {
      const s = window.getSelection();
      if (!s || s.isCollapsed || !pagesRef.current) return setSel(null);
      const node = s.anchorNode instanceof Element ? s.anchorNode : s.anchorNode?.parentElement;
      const el = node?.closest('[data-block]') as HTMLElement | null;
      if (!el || !pagesRef.current.contains(el)) return setSel(null);
      const r = s.getRangeAt(0).getBoundingClientRect();
      const host = pagesRef.current.getBoundingClientRect();
      setSel({ x: Math.min(Math.max(r.left + r.width / 2 - host.left, 200), host.width - 200), y: r.top - host.top, b: r.bottom - host.top, blockId: el.dataset.block!, text: s.toString().slice(0, 140) });
    };
    document.addEventListener('selectionchange', onSel);
    return () => document.removeEventListener('selectionchange', onSel);
  }, []);

  // Keyboard undo/redo outside text fields
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function flash(id: string | null) {
    setHighlight(id);
    window.setTimeout(() => setHighlight(null), 1800);
  }

  function pushAi(msg: Omit<ChatMsg, 'id' | 'from'>) {
    setState((s) => ({ chat: [...s.chat.map((m) => ({ ...m, undoable: false, chips: undefined })), { id: uid('m'), from: 'ai', ...msg }] }));
  }

  function onTextIn(ci: number, blockId: string, text: string, itemIndex?: number) {
    commit(
      editBlock(book, ci, blockId, (b) => {
        if (b.type === 'image') return { ...b, caption: text };
        if (b.type === 'week') return { ...b, title: text };
        if (b.type === 'checklist' && itemIndex === -1) return { ...b, title: text };
        if (itemIndex !== undefined && 'items' in b) return { ...b, items: b.items.map((x, i) => (i === itemIndex ? text : x)) };
        return { ...b, text } as Block;
      }),
    );
  }

  type Kind = 'simpler' | 'shorter' | 'warmer' | 'another';
  function changeBlock(blockId: string, kind: Kind, asked?: string) {
    const before = book;
    const fn = kind === 'simpler' ? simplify : kind === 'shorter' ? shorten : kind === 'warmer' ? warmer : (t: string) => anotherVersion(t);
    const ci = Math.max(0, book.chapters.findIndex((c) => c.blocks.some((b) => b.id === blockId)));
    commit(editBlock(book, ci, blockId, (b) => transformBlock(b, fn)));
    flash(blockId);
    if (asked) setState((s) => ({ chat: [...s.chat, { id: uid('m'), from: 'user', text: asked }] }));
    pushAi({
      text: { simpler: 'Simplified.', shorter: 'Shortened.', warmer: 'Warmer now.', another: 'Here’s another version.' }[kind],
      summary: ['1 block changed'],
      undoable: true,
      before,
      chips: kind === 'another' ? ['Warmer', 'Shorter'] : ['Another version'],
    });
  }

  async function onImageIn(ci: number, blockId: string, file: File) {
    try {
      const src = await readImage(file);
      commit(editBlock(book, ci, blockId, (b) => (b.type === 'image' ? { ...b, src } : b)));
      toast('Image added', true);
    } catch {
      toast('That image couldn’t be read. Try a JPG or PNG.');
    }
  }

  function insertPage(after: number, tpl: PageTemplate) {
    if (!paged) return;
    const spec = paged.pages[after];
    const last = book.chapters.length - 1;
    if (tpl === 'chapter') {
      const at = spec.kind === 'cover' || spec.kind === 'contents' ? 0 : spec.kind === 'about' ? last + 1 : spec.ch + 1;
      const c = { id: uid('c'), title: '', summary: '', source: 'Your words' as const, layout: 'classic' as const, blocks: [{ id: uid('b'), type: 'p' as const, text: '' }] };
      const chapters = [...book.chapters];
      chapters.splice(at, 0, c);
      commit({ ...book, chapters });
      setView('one');
      setScrollTo(`ch-${at}`);
      toast('Chapter added', true);
      return;
    }
    let ci = 0;
    let pos = 0;
    if (spec.kind === 'body') {
      ci = spec.ch;
      const lastId = spec.blocks[spec.blocks.length - 1]?.id;
      pos = book.chapters[ci].blocks.findIndex((b) => b.id === lastId) + 1;
    } else if (spec.kind === 'opener') {
      ci = spec.ch;
      pos = 0;
    } else if (spec.kind === 'about') {
      ci = last;
      pos = book.chapters[last].blocks.length;
    }
    const blocks = templateBlocks(tpl);
    const next = { ...book, chapters: book.chapters.map((c, i) => (i === ci ? { ...c, blocks: [...c.blocks.slice(0, pos), ...blocks, ...c.blocks.slice(pos)] } : c)) };
    commit(next);
    setView('one');
    setScrollTo(`block:${blocks[1].id}`);
    toast(`${PAGE_TEMPLATES.find((p) => p.key === tpl)?.name} page added`, true);
  }

  function selectionAction(kind: Kind) {
    if (!sel) return;
    changeBlock(sel.blockId, kind);
    window.getSelection()?.removeAllRanges();
    setSel(null);
  }

  function openAsk(scope: 'block' | 'page', x: number, y: number, blockId?: string, quote?: string, bottom?: number) {
    // Open below when there isn't room above (top of the page).
    const below = y < 260;
    setAsk({ scope, x, y: below ? (bottom ?? y) : y, blockId, quote, below });
    setAskText('');
    setAskHint(false);
    if (blockId) setHighlight(null);
    setSel(null);
    window.getSelection()?.removeAllRanges();
  }

  function submitAsk(text: string) {
    if (!ask || !text.trim()) return;
    const q = text.toLowerCase();
    if (ask.scope === 'page') {
      setAsk(null);
      send(text);
      return;
    }
    const kind: Kind | null = /another|other|version|rewrite|different|reword|rephrase|redo/.test(q)
      ? 'another'
      : /simpl|easier|plain|clear/.test(q)
        ? 'simpler'
        : /short|concise|trim|cut|less/.test(q)
          ? 'shorter'
          : /warm|friendly|kind|soft|personal|fun|playful|light/.test(q)
            ? 'warmer'
            : null;
    if (!kind) return setAskHint(true);
    changeBlock(ask.blockId!, kind, `${text} — “${(ask.quote ?? '').slice(0, 50)}${(ask.quote ?? '').length > 50 ? '…' : ''}”`);
    setAsk(null);
  }

  function send(text: string) {
    const q = text.trim();
    if (!q || thinking) return;
    setInput('');
    setState((s) => ({ chat: [...s.chat, { id: uid('m'), from: 'user', text: q }] }));
    setThinking(/every|each|all|whole/i.test(q) ? 'Working through every chapter…' : `Working on “${ch.title}”…`);
    window.setTimeout(() => {
      setThinking(null);
      const before = getState().book!;
      const r = runAssistant(q, before, current, analysis);
      if (r.kind === 'change') {
        commit(r.book);
        if (r.focus !== undefined) setState({ current: Math.min(r.focus, r.book.chapters.length - 1) });
        pushAi({ text: r.reply, summary: r.summary, undoable: true, before, chips: r.next });
        setFlashCh(r.focus ?? current);
        window.setTimeout(() => setFlashCh(null), 1800);
      } else if (r.kind === 'clarify') {
        pushAi({ text: r.reply, chips: r.chips });
      } else {
        pushAi({ text: r.reply });
        if (r.goto === 'cover') setState({ coverNext: 'editor' });
        window.setTimeout(() => go(r.goto), 500);
      }
    }, 1100);
  }

  function undoMsg(m: ChatMsg) {
    if (!m.before) return;
    commit(m.before);
    setState((s) => ({ chat: s.chat.map((x) => (x.id === m.id ? { ...x, undone: true, undoable: false } : x)) }));
    toast('Change undone');
  }

  const setLayout = (l: Layout) => commit({ ...book, chapters: book.chapters.map((c, i) => (i === current ? { ...c, layout: l } : c)) });
  const setStyle = (st: BookStyle, e?: React.MouseEvent) => {
    if (book.style && st.id === book.style.id && !st.custom) return;
    const apply = () => commit({ ...book, style: st });
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (doc.startViewTransition && e && !reduce) {
      document.documentElement.style.setProperty('--vt-x', `${e.clientX}px`);
      document.documentElement.style.setProperty('--vt-y', `${e.clientY}px`);
      doc.startViewTransition(() => flushSync(apply));
    } else apply();
  };
  const open = (i: number) => {
    setState({ current: i });
    const el = document.getElementById(`ch-${i}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const words = wordsIn(ch.blocks);
  const scale = view === 'one' ? Math.min(1.2, (canvasW - 8) / PAGE_W) : view === 'two' ? Math.min(1, (canvasW - 24) / 2 / PAGE_W) : Math.min(0.62, (canvasW - 48) / 4 / PAGE_W);
  const editChapter = (ci: number, patch: Partial<Book['chapters'][number]>) => commit({ ...book, chapters: book.chapters.map((c, i) => (i === ci ? { ...c, ...patch } : c)) });

  function renderPage(spec: PageSpec, n: number) {
    if (spec.kind === 'cover')
      return (
        <button className="page page-cover ed-cover-page" onClick={() => (setState({ coverNext: 'editor' }), go('cover'))} aria-label="Open the cover">
          <BookCover book={book} width={PAGE_W} />
        </button>
      );
    if (spec.kind === 'opener') {
      const c = book.chapters[spec.ch];
      return (
        <div className="page page-opener">
          <div className="page-inner">
            <OpenerView book={book} ch={c} index={spec.ch} editable={view !== 'grid'} onTitle={(t) => editChapter(spec.ch, { title: t })} onSummary={(t) => editChapter(spec.ch, { summary: t })} />
          </div>
          <p className="page-no">{n}</p>
        </div>
      );
    }
    if (spec.kind === 'body') {
      const c = book.chapters[spec.ch];
      return (
        <div className="page page-body">
          <p className="page-running">{c.title}</p>
          {view !== 'grid' && (
            <button
              className="page-ask"
              onClick={(e) => {
                setState({ current: spec.ch });
                const host = pagesRef.current!.getBoundingClientRect();
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                openAsk('page', Math.min(r.left + r.width / 2 - host.left, host.width - 200), r.top - host.top, undefined, undefined, r.bottom - host.top);
              }}
            >
              <Icon name="sparkle" size={14} /> Ask AI to change this page
            </button>
          )}
          <div className="page-inner">
            <div className={`bk-body layout-${c.layout}`}>
              {spec.blocks.map((bk) => (
                <BlockView key={bk.id} b={bk} editable={view !== 'grid'} onText={(id, t, k) => onTextIn(spec.ch, id, t, k)} onImage={(id, f) => onImageIn(spec.ch, id, f)} highlight={ask?.blockId ?? highlight} />
              ))}
            </div>
          </div>
          <p className="page-no">{n}</p>
        </div>
      );
    }
    return <PageView book={book} spec={spec} n={n} paged={paged ?? undefined} />;
  }

  return (
    <main className="screen editor" id="main">
      {/* Left: the book */}
      <nav className="ed-nav" aria-label="Book pages">
        <p className="overline nav-label">Chapters</p>
        <ol className="nav-list">
          {book.chapters.map((c, i) => (
            <li key={c.id}>
              <button className={`nav-item ${i === current ? 'is-current' : ''}`} aria-current={i === current ? 'page' : undefined} onClick={() => open(i)}>
                <span className="mono nav-n">{String(i + 1).padStart(2, '0')}</span>
                <span className="nav-t">{c.title}</span>
                {(c.source === 'New' || c.source === 'To fill') && <span className={`nav-dot dot-${c.source === 'New' ? 'new' : 'fill'}`} title={c.source} aria-label={c.source} />}
              </button>
            </li>
          ))}
        </ol>
        <button className="link-btn nav-add" onClick={() => { setInput('Add a chapter about '); inputRef.current?.focus(); }}>
          <Icon name="plus" size={14} /> Add a chapter
        </button>
        <button className="nav-cover-mini" onClick={() => (setState({ coverNext: 'editor' }), go('cover'))}>
          <BookCover book={book} width={28} />
          <span>Cover</span>
          <Icon name="chevron" size={14} />
        </button>
      </nav>

      {/* Center: the living document — single ebook pages in one scroll */}
      <section className="ed-center">
        <div className="ed-toolbar" role="toolbar" aria-label="Book tools">
          <div className="tabs" role="tablist" aria-label="Mode">
            {(['write', 'design'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={`tab ${tab === t ? 'is-on' : ''}`} onClick={() => setTab(t)}>
                <Icon name={t === 'write' ? 'pencil' : 'layout'} size={15} /> {t === 'write' ? 'Write' : 'Design'}
              </button>
            ))}
          </div>
          <span className="tb-sep" />
          <div className="seg seg-icons" role="radiogroup" aria-label="Page view">
            {VIEWS.map((v) => (
              <button key={v.key} role="radio" aria-checked={view === v.key} aria-label={v.label} title={v.label} className={`seg-btn ${view === v.key ? 'is-on' : ''}`} onClick={() => setView(v.key)}>
                <Icon name={v.icon} size={15} />
              </button>
            ))}
          </div>
          <span className="tb-sep" />
          <IconButton icon="undo" label="Undo (⌘Z)" disabled={!canUndo} onClick={() => undo()} />
          <IconButton icon="redo" label="Redo (⇧⌘Z)" disabled={!canRedo} onClick={() => redo()} />
          <span className="grow" />
          <Button onClick={() => { setState({ coverNext: 'export' }); go('cover'); }}>Continue to cover</Button>
        </div>

        <div className="ed-canvas" ref={canvasRef}>
          {saveState === 'error' && (
            <div className="banner banner-error" role="alert">
              <Icon name="alert" size={18} />
              <p>
                <b>Last change not saved.</b> It’s kept on this device.
              </p>
              <Button size="sm" variant="secondary" icon="refresh" onClick={() => simulateSave()}>
                Retry now
              </Button>
            </div>
          )}

          {!firstLook.dismissed && !firstLook.cover && (
            <div className="banner banner-neutral cover-ask">
              <BookCover book={book} width={34} />
              <p>Want to work on the cover first?</p>
              <Button size="sm" variant="secondary" onClick={() => (setState({ coverNext: 'editor' }), go('cover'))}>
                Open the cover
              </Button>
              <IconButton icon="x" size="sm" label="Dismiss" onClick={() => setState((s) => ({ firstLook: { ...s.firstLook, dismissed: true } }))} />
            </div>
          )}

          <div className="ed-meta">
            <SourceTagEl source={ch.source} />
            <span className="small muted">{SOURCE_HINT[ch.source]}</span>
            <span className="grow" />
            <span className="mono muted">
              Chapter {current + 1} of {book.chapters.length} · {words} words
            </span>
          </div>

          <div className={`pages-wrap ${ask?.blockId ? 'is-asking' : ''}`} ref={pagesRef}>
            {!paged ? (
              <div className="preview-loading">
                <span className="btn-spinner" /> Laying out pages…
              </div>
            ) : (
              <BookCtx.Provider value={book}>
              <div className={`book ed-pages view-${view}`} {...bookAttrs(book)}>
                {paged.pages.flatMap((spec, i) => {
                  const chi = 'ch' in spec ? spec.ch : -1;
                  const isOpener = spec.kind === 'opener';
                  const pageEl = (
                    <div
                      key={i}
                      id={isOpener ? `ch-${chi}` : undefined}
                      data-ch={chi}
                      className={`ed-page ${chi === flashCh ? 'is-flash' : ''}`}
                      style={{ width: PAGE_W * scale, height: PAGE_H * scale, animationDelay: `${Math.min(i, 8) * 40}ms` }}
                      onClick={view === 'grid' && spec.kind !== 'cover' ? () => { setView('one'); window.setTimeout(() => document.querySelectorAll('.ed-page')[i]?.scrollIntoView({ block: 'start' }), 60); } : undefined}
                    >
                      <div className="ed-page-scale" style={{ transform: `scale(${scale})` }}>
                        {renderPage(spec, i + 1)}
                      </div>
                    </div>
                  );
                  const insert =
                    view === 'one' && i < paged.pages.length - 1 ? (
                      <div key={`ins-${i}`} className="page-insert" style={{ width: PAGE_W * scale }}>
                        <button onClick={() => setPicker(i)} aria-label={`Add a page after page ${i + 1}`}>
                          <Icon name="plus" size={14} /> Add page
                        </button>
                      </div>
                    ) : null;
                  return insert ? [pageEl, insert] : [pageEl];
                })}
                <button className="page-add-tile" style={{ width: PAGE_W * scale, height: view === 'one' ? 160 : PAGE_H * scale }} onClick={() => setPicker(paged.pages.length - 1)}>
                  <span className="page-add-plus">
                    <Icon name="plus" size={18} />
                  </span>
                  <span className="page-add-label">Add page</span>
                </button>
              </div>
              </BookCtx.Provider>
            )}
            {sel && (
              <div className="sel-toolbar" style={{ left: sel.x, top: sel.y }} role="toolbar" aria-label="Change selected text" onMouseDown={(e) => e.preventDefault()}>
                <button className="sel-primary" onClick={() => openAsk('block', sel.x, sel.y, sel.blockId, sel.text, sel.b)}>
                  <Icon name="sparkle" size={14} /> Ask AI to change
                </button>
                <span className="sel-sep" />
                <button onClick={() => selectionAction('another')}>Another version</button>
                <button onClick={() => selectionAction('simpler')}>Simpler</button>
                <button onClick={() => selectionAction('shorter')}>Shorter</button>
                <button onClick={() => selectionAction('warmer')}>Warmer</button>
              </div>
            )}
            {ask && (
              <div className={`ask-pop ${ask.below ? 'below' : ''}`} style={{ left: ask.x, top: ask.y }} role="dialog" aria-label="Ask AI to change" onKeyDown={(e) => e.key === 'Escape' && setAsk(null)}>
                <div className="ask-head">
                  <p className="ask-title">
                    <Icon name="sparkle" size={14} /> Ask AI to change {ask.scope === 'page' ? 'this page' : 'this part'}
                  </p>
                  <IconButton icon="x" size="sm" label="Close" onClick={() => setAsk(null)} />
                </div>
                {ask.quote && <p className="ask-quote">“{ask.quote.length > 90 ? ask.quote.slice(0, 90) + '…' : ask.quote}”</p>}
                <form
                  className="ask-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    submitAsk(askText);
                  }}
                >
                  <input className="input" autoFocus value={askText} onChange={(e) => { setAskText(e.target.value); setAskHint(false); }} placeholder={ask.scope === 'page' ? 'e.g. Add a journal prompt at the end' : 'e.g. Make it sound more like me'} aria-label="What should change?" />
                  <IconButton icon="send" label="Apply" variant="primary" type="submit" disabled={!askText.trim()} />
                </form>
                {askHint && <p className="ask-hint">Here I can rewrite, simplify, shorten or warm up the text. Use the chat for bigger changes.</p>}
                <div className="msg-chips">
                  {(ask.scope === 'page' ? ['Another version', 'Shorter', 'Simpler words', 'Add a journal prompt'] : ['Another version', 'Simpler', 'Shorter', 'Warmer']).map((c) => (
                    <button key={c} className="chip chip-sm" onClick={() => submitAsk(c)}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      </section>

      {picker !== null && <PagePicker theme={book} onPick={(t) => { insertPage(picker, t); setPicker(null); }} onClose={() => setPicker(null)} />}

      {/* Right: assistant */}
      {tab === 'design' ? (
        <DesignPanel book={book} current={current} setStyle={setStyle} setLayout={setLayout} analysis={analysis} brief={brief} />
      ) : (
      <aside className="ed-chat" aria-label="Assistant">
        <div className="chat-head">
          <p className="chat-title">
            <Icon name="sparkle" size={16} /> Assistant
          </p>
          <p className="caption">Every change can be undone.</p>
        </div>
        <div className="chat-log" aria-live="polite">
          {chat.map((m) => (
            <div key={m.id} className={`msg msg-${m.from} ${m.summary ? 'msg-card' : ''} ${m.undone ? 'is-undone' : ''}`}>
              <p>{m.text}</p>
              {m.summary && (
                <ul className="msg-summary">
                  {m.summary.map((s) => (
                    <li key={s}>
                      <Icon name="check" size={12} stroke={2.4} /> {s}
                    </li>
                  ))}
                </ul>
              )}
              {m.undoable && !m.undone && m.before && (
                <button className="msg-undo" onClick={() => undoMsg(m)}>
                  <Icon name="undo" size={14} /> Undo
                </button>
              )}
              {m.undone && <p className="msg-undone mono">Undone</p>}
              {m.chips && (
                <div className="suggests">
                  {m.chips.map((c) => (
                    <button key={c} className="suggest" onClick={() => send(c)}>
                      <Icon name="arrow-right" size={13} /> {c}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {thinking && (
            <div className="msg msg-ai is-thinking">
              <span className="g-typing" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              <p>{thinking}</p>
            </div>
          )}
          <div ref={chatEnd} />
        </div>
        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <label htmlFor="ask" className="sr-only">
            Ask the assistant
          </label>
          <textarea
            id="ask"
            ref={inputRef}
            rows={2}
            value={input}
            placeholder={`e.g. Make “${ch.title}” warmer`}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          <IconButton icon="send" label="Send" variant="primary" type="submit" disabled={!input.trim() || !!thinking} />
        </form>
      </aside>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Design tab                                                          */
/* ------------------------------------------------------------------ */

function StylePreview({ st }: { st: BookStyle }) {
  const p = st.palette;
  return (
    <span className="sp" style={{ background: p.page, color: p.ink }} aria-hidden="true">
      <span className="sp-cover" style={{ background: p.cover }}>
        <span style={{ fontFamily: DISPLAY_FONTS[st.display].stack, fontStyle: st.displayItalic ? 'italic' : 'normal', color: p.coverInk, fontWeight: st.display === 'syne' ? 700 : 400 }}>Aa</span>
      </span>
      <span className="sp-lines">
        <span style={{ fontFamily: DISPLAY_FONTS[st.display].stack, fontStyle: st.displayItalic ? 'italic' : 'normal', color: p.head, fontWeight: st.display === 'syne' ? 700 : 400 }}>Chapter</span>
        <i style={{ background: p.ink }} />
        <i style={{ background: p.ink, width: '70%' }} />
        <i style={{ background: p.accent, width: '40%', height: 5 }} />
      </span>
    </span>
  );
}

function DesignPanel({ book, current, setStyle, setLayout, analysis, brief }: { book: Book; current: number; setStyle: (st: BookStyle, e?: React.MouseEvent) => void; setLayout: (l: Layout) => void; analysis: Analysis; brief: Brief }) {
  const ch = book.chapters[current];
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'out' | 'in'>('idle');
  const [customOpen, setCustomOpen] = useState(!!book.style?.custom);
  const suggestions = useMemo(() => suggestStyles(analysis, brief, round), [analysis, brief, round]);
  const cur = book.style ?? STYLE_LIBRARY[4];
  const set = (patch: Partial<Book>, label: string) => {
    commit({ ...book, ...patch });
    toast(label, true);
  };
  const custom = (patch: Parameters<typeof customStyle>[1]) => setStyle(customStyle(cur, patch));

  function shuffle() {
    if (phase !== 'idle') return;
    setPhase('out');
    window.setTimeout(() => {
      setRound((r) => r + 1);
      setPhase('in');
      window.setTimeout(() => setPhase('idle'), 650);
    }, 300);
  }

  return (
    <aside className="ed-chat design-panel" aria-label="Design">
      <div className="chat-head">
        <p className="chat-title">
          <Icon name="layout" size={16} /> Design
        </p>
        <p className="caption">Styles change every page, the illustrations and the cover.</p>
      </div>
      <div className="dp-body">
        <section>
          <div className="dp-head">
            <p className="overline">Suggested for your book</p>
            <Button variant="secondary" size="sm" icon="shuffle" onClick={shuffle} className={phase !== 'idle' ? 'is-shuffling more-ideas' : 'more-ideas'}>
              Shuffle
            </Button>
          </div>
          <div className={`dp-styles phase-${phase}`} role="radiogroup" aria-label="Suggested styles">
            {suggestions.map(({ style: st, why }, i) => (
              <button key={st.id} role="radio" aria-checked={cur.id === st.id} className={`dp-style deal ${cur.id === st.id ? 'is-on' : ''}`} style={{ '--i': i } as React.CSSProperties} onClick={(e) => setStyle(st, e)}>
                <StylePreview st={st} />
                <span className="dp-style-text">
                  <span className="dp-t-name">{st.name}</span>
                  <span className="dp-t-text">{why}</span>
                  <span className="dp-t-meta mono">
                    {DISPLAY_FONTS[st.display].name} · {ILLUS[st.illus]}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section>
          <button className={`dp-custom-toggle ${customOpen ? 'is-open' : ''}`} onClick={() => setCustomOpen((o) => !o)} aria-expanded={customOpen}>
            <span>
              <span className="dp-t-name">Customize{cur.custom ? ' · on' : ''}</span>
              <span className="dp-t-text">Pick your own colours, type and illustrations</span>
            </span>
            <Icon name="chevron-down" size={16} />
          </button>
          {customOpen && (
            <div className="dp-custom">
              <p className="dp-label">Colours</p>
              <div className="dp-palettes" role="radiogroup" aria-label="Colours">
                {PALETTES.map((p) => (
                  <button key={p.name} role="radio" aria-checked={cur.palette.name === p.name} title={p.name} aria-label={p.name} className={`dp-pal ${cur.palette.name === p.name ? 'is-on' : ''}`} onClick={() => custom({ palette: p })}>
                    <span style={{ background: p.page }} />
                    <span style={{ background: p.ink }} />
                    <span style={{ background: p.accent }} />
                  </button>
                ))}
              </div>
              <p className="dp-label">Titles</p>
              <div className="dp-fonts" role="radiogroup" aria-label="Title typeface">
                {(Object.keys(DISPLAY_FONTS) as DisplayFont[]).map((f) => (
                  <button key={f} role="radio" aria-checked={cur.display === f} className={`dp-font ${cur.display === f ? 'is-on' : ''}`} style={{ fontFamily: DISPLAY_FONTS[f].stack, fontStyle: f === 'cormorant' ? 'italic' : 'normal', fontWeight: f === 'syne' ? 700 : 400 }} onClick={() => custom({ display: f })}>
                    {DISPLAY_FONTS[f].name}
                  </button>
                ))}
              </div>
              <p className="dp-label">Text</p>
              <div className="dp-fonts" role="radiogroup" aria-label="Text typeface">
                {(Object.keys(BODY_FONTS) as BodyFont[]).map((f) => (
                  <button key={f} role="radio" aria-checked={cur.body === f} className={`dp-font dp-font-body ${cur.body === f ? 'is-on' : ''}`} style={{ fontFamily: BODY_FONTS[f].stack }} onClick={() => custom({ body: f })}>
                    {BODY_FONTS[f].name}
                  </button>
                ))}
              </div>
              <p className="dp-label">Illustrations</p>
              <div className="dp-illus" role="radiogroup" aria-label="Illustration style">
                {(Object.keys(ILLUS) as IllusStyle[]).map((k) => (
                  <button key={k} role="radio" aria-checked={cur.illus === k} className={`dp-illu ${cur.illus === k ? 'is-on' : ''}`} onClick={() => custom({ illus: k })}>
                    <span className="dp-illu-art" style={{ background: cur.palette.page }}>
                      {k === 'none' ? <span className="dp-none">—</span> : <MotifSvg theme={book.theme} ink={cur.palette.ink} second={cur.palette.accent} paper={cur.palette.page} soft={cur.palette.soft} illus={k} w={40} />}
                    </span>
                    {ILLUS[k]}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section>
          <p className="overline">Text size</p>
          <div className="seg dp-seg" role="radiogroup" aria-label="Text size">
            {(['s', 'm', 'l'] as const).map((z) => (
              <button key={z} role="radio" aria-checked={(book.textSize ?? 'm') === z} className={`seg-btn ${(book.textSize ?? 'm') === z ? 'is-on' : ''}`} onClick={() => set({ textSize: z }, `Text size: ${z === 's' ? 'Small' : z === 'm' ? 'Medium' : 'Large'}`)}>
                {z === 's' ? 'Small' : z === 'm' ? 'Medium' : 'Large'}
              </button>
            ))}
          </div>
        </section>

        <section>
          <p className="overline">Chapter layout · {ch.title}</p>
          <div className="seg dp-seg" role="radiogroup" aria-label="Chapter layout">
            {LAYOUTS.map((l) => (
              <button key={l.key} role="radio" aria-checked={ch.layout === l.key} className={`seg-btn ${ch.layout === l.key ? 'is-on' : ''}`} onClick={() => setLayout(l.key)}>
                <Icon name={l.icon} size={14} /> {l.label}
              </button>
            ))}
          </div>
          <button className="link-btn dp-all" onClick={() => set({ chapters: book.chapters.map((c) => ({ ...c, layout: ch.layout })) }, `${LAYOUTS.find((l) => l.key === ch.layout)?.label} on every chapter`)}>
            Use this layout on every chapter
          </button>
        </section>

        <section>
          <p className="overline">Cover</p>
          <button className="dp-cover" onClick={() => (setState({ coverNext: 'editor' }), go('cover'))}>
            <BookCover book={book} width={56} />
            <span>
              <span className="dp-t-name">Edit the cover</span>
              <span className="dp-t-text">Follows your style · six designs</span>
            </span>
            <Icon name="chevron" size={16} />
          </button>
        </section>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Add a page                                                          */
/* ------------------------------------------------------------------ */

function TemplateSketch({ t, book }: { t: PageTemplate; book: Book }) {
  const p = book.style?.palette;
  const ink = p?.ink ?? '#1E1813';
  const acc = p?.accent ?? '#D4F25A';
  const bar = (w: string, h = 3, c = ink, o = 0.35) => <i style={{ width: w, height: h, background: c, opacity: o }} />;
  return (
    <span className="tpl-sketch" style={{ background: p?.page ?? '#FFFAF2' }} aria-hidden="true">
      {t === 'text' && (<>{bar('55%', 6, ink, 0.8)}{bar('90%')}{bar('85%')}{bar('92%')}{bar('60%')}</>)}
      {t === 'chapter' && (<><span className="tpl-num" style={{ color: ink }}>01</span>{bar('70%', 8, ink, 0.85)}{bar('50%', 3)}<span className="tpl-dot" style={{ background: acc }} /></>)}
      {t === 'image' && (<><span className="tpl-img" style={{ background: p?.soft ?? '#F3EADB' }}><span style={{ background: acc }} /></span>{bar('60%')}</>)}
      {t === 'quote' && (<><span className="tpl-q" style={{ borderColor: acc }}>{bar('85%', 5, ink, 0.7)}{bar('70%', 5, ink, 0.7)}{bar('40%', 5, ink, 0.7)}</span></>)}
      {t === 'checklist' && (<>{bar('50%', 5, ink, 0.8)}{[0, 1, 2, 3].map((k) => <span key={k} className="tpl-row"><b style={{ borderColor: ink }} />{bar('70%')}</span>)}</>)}
      {t === 'questions' && (<>{[0, 1, 2].map((k) => <span key={k} className="tpl-qa">{bar('65%', 4, ink, 0.7)}{bar('100%', 1, ink, 0.25)}{bar('100%', 1, ink, 0.25)}</span>)}</>)}
      {t === 'week' && (<>{bar('40%', 5, ink, 0.8)}{[0, 1, 2, 3, 4, 5, 6].map((k) => <span key={k} className="tpl-row">{bar('22%', 3, acc, 1)}{bar('70%', 1, ink, 0.3)}</span>)}</>)}
    </span>
  );
}

function PagePicker({ theme: book, onPick, onClose }: { theme: Book; onPick: (t: PageTemplate) => void; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Add a page">
        <div className="modal-head">
          <p className="card-title">Add a page</p>
          <IconButton icon="x" size="sm" label="Close" onClick={onClose} />
        </div>
        <div className="tpl-grid">
          {PAGE_TEMPLATES.map((t, i) => (
            <button key={t.key} className="tpl" onClick={() => onPick(t.key)} autoFocus={i === 0} style={{ '--i': i } as React.CSSProperties}>
              <TemplateSketch t={t.key} book={book} />
              <span className="dp-t-name">{t.name}</span>
              <span className="dp-t-text">{t.text}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
