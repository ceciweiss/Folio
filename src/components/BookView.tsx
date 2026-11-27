import type * as React from 'react';
import { createContext, useContext, useRef } from 'react';
import type { Block, Book, Chapter, Template, ThemeKey } from '../types';
import { CoverArt, MotifSvg } from './CoverArt';
import { styleVars } from '../content/styles';
import { useStore } from '../store';

// The book itself. Same components render the editor spread, the export pages,
// the reader view and the PDF — so what you edit is what readers get.

const MOTIF_SMALL: Record<ThemeKey, string> = {
  tarot: 'M30 15h40v70H30zM50 35a10 10 0 100 20 10 10 0 000-20zM38 74h24',
  plants: 'M33 68h34l-4 22H37zM50 68V30M50 56c-13-2-19-11-17-22 11 1 18 9 17 22zM50 46c11-1 17-9 16-19-10 0-16 8-16 19z',
  baking: 'M16 70c0-21 15-32 34-32s34 11 34 32zM14 70h72M36 50l6 8M48 46l6 8M60 50l6 8',
  fitness: 'M20 72V56c13 0 21-6 27-15l11 13c9 5 19 7 23 9 3 2 2 9-2 9zM20 66h62',
  money: 'M30 60a20 6 0 1040 0 20 6 0 10-40 0zM30 60v24c0 3 9 6 20 6s20-3 20-6V60M50 54V32',
  travel: 'M14 80l25-37 15 21 10-13 22 29zM66 21a10 10 0 100 20 10 10 0 000-20z',
  mind: 'M60 20a24 24 0 1026 28 19 19 0 01-26-28z',
  craft: 'M26 74l38-38 9 9-38 38-12 3zM58 42l9 9',
  general: 'M14 30c13-5 26-3 36 6 10-9 23-11 36-6v46c-13-5-26-3-36 6-10-9-23-11-36-6zM50 36v46',
};

// Page colours per template, resolved here (not CSS vars) so PDF rendering keeps them.
const MOTIF_INK: Record<Template, { ink: string; second: string }> = {
  pen: { ink: '#1E1813', second: '#D4F25A' },
  riso: { ink: '#1E1813', second: '#8FBDBF' },
  kraft: { ink: '#5C3F2B', second: '#CDB08C' },
};

/** Design attributes the book CSS reads. Use on every element that renders the book. */
export function bookAttrs(book: Book) {
  return {
    'data-template': book.template,
    'data-type': book.style ? 'styled' : book.typeset ?? 'editorial',
    'data-size': book.textSize ?? 'm',
    'data-illus': book.illustrations === false || book.style?.illus === 'none' ? 'off' : 'on',
    style: book.style ? (styleVars(book.style) as React.CSSProperties) : undefined,
  } as unknown as Record<string, string> & { style?: React.CSSProperties };
}

/** Same as bookAttrs, for plain DOM hosts (pagination, PDF rendering). */
export function applyBookAttrs(el: HTMLElement, book: Book) {
  const a = bookAttrs(book);
  for (const [k, v] of Object.entries(a)) if (k.startsWith('data-') && typeof v === 'string') el.setAttribute(k, v);
  if (book.style) for (const [k, v] of Object.entries(styleVars(book.style))) el.style.setProperty(k, v);
}

export function Motif({ theme, size = 64, template = 'pen', book }: { theme: ThemeKey; size?: number; template?: Template; book?: Book }) {
  const st = book?.style;
  const c = st ? { ink: st.palette.ink, second: st.palette.accent } : MOTIF_INK[template];
  return (
    <span className="bk-motif">
      <MotifSvg theme={theme} ink={c.ink} second={c.second} paper={st?.palette.page ?? '#FFFAF2'} soft={st?.palette.soft} illus={st?.illus ?? 'line'} w={size} off={3} />
    </span>
  );
}
export { MOTIF_SMALL };

type EditProps = {
  editable?: boolean;
  onText?: (blockId: string, text: string, itemIndex?: number) => void;
  onImage?: (blockId: string, file: File) => void;
  highlight?: string | null;
};

/** Lets blocks reach the book (style, theme) without prop drilling. */
export const BookCtx = createContext<Book | null>(null);

function Editable({ as: Tag, text, editable, onCommit, className, blockId, placeholder }: { as: keyof React.JSX.IntrinsicElements; text: string; editable?: boolean; onCommit?: (t: string) => void; className?: string; blockId?: string; placeholder?: string }) {
  const T = Tag as unknown as React.ElementType;
  if (!editable) return <T className={className}>{text}</T>;
  return (
    <T
      className={`${className ?? ''} is-editable`}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      data-block={blockId}
      data-placeholder={placeholder}
      key={text}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        const t = e.currentTarget.innerText.replace(/\s+\n/g, '\n').trim();
        if (t !== text) onCommit?.(t);
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          (e.currentTarget as HTMLElement).blur();
        }
        if (e.key === 'Escape') {
          e.currentTarget.innerText = text;
          (e.currentTarget as HTMLElement).blur();
        }
      }}
    >
      {text}
    </T>
  );
}

function ImageBlock({ b, editable, onText, onImage, hl }: { b: Extract<Block, { type: 'image' }>; hl: string } & EditProps) {
  const book = useContext(BookCtx);
  const ref = useRef<HTMLInputElement>(null);
  const st = book?.style;
  return (
    <figure className={`bk-figure${hl}`}>
      <div className="bk-image" style={st ? { background: st.palette.soft } : undefined}>
        {b.src ? (
          <img src={b.src} alt={b.caption || 'Image'} />
        ) : book ? (
          <MotifSvg theme={book.theme} ink={st?.palette.ink ?? '#1E1813'} second={st?.palette.accent ?? '#D4F25A'} paper={st?.palette.page ?? '#FFFAF2'} soft={st?.palette.soft} illus={st?.illus === 'none' ? 'line' : st?.illus ?? 'line'} w={150} />
        ) : null}
        {editable && (
          <>
            <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onImage?.(b.id, f); e.target.value = ''; }} />
            <button className="bk-image-btn" onClick={() => ref.current?.click()}>
              {b.src ? 'Replace image' : 'Add your image'}
            </button>
          </>
        )}
      </div>
      <Editable as="figcaption" text={b.caption} editable={editable} blockId={b.id} placeholder="Add a caption" onCommit={(t) => onText?.(b.id, t)} />
    </figure>
  );
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function BlockView({ b, editable, onText, onImage, highlight }: { b: Block } & EditProps) {
  const hl = highlight === b.id ? ' is-highlight' : '';
  switch (b.type) {
    case 'pagebreak':
      return null;
    case 'image':
      return <ImageBlock b={b} editable={editable} onText={onText} onImage={onImage} hl={hl} />;
    case 'bigquote':
      return (
        <blockquote className={`bk-pagequote${hl}`}>
          <Editable as="p" text={b.text} editable={editable} blockId={b.id} placeholder="Type a line worth remembering" onCommit={(t) => onText?.(b.id, t)} />
        </blockquote>
      );
    case 'checklist':
      return (
        <div className={`bk-checklist${hl}`}>
          <Editable as="h3" className="bk-h3" text={b.title} editable={editable} blockId={b.id} placeholder="Checklist title" onCommit={(t) => onText?.(b.id, t, -1)} />
          <ul>
            {b.items.map((it, i) => (
              <li key={i}>
                <span className="bk-box" aria-hidden="true" />
                <Editable as="span" text={it} editable={editable} blockId={b.id} placeholder="Something to do" onCommit={(t) => onText?.(b.id, t, i)} />
              </li>
            ))}
          </ul>
        </div>
      );
    case 'questions':
      return (
        <div className={`bk-questions${hl}`}>
          {b.items.map((it, i) => (
            <div key={i} className="bk-q">
              <Editable as="p" className="bk-q-text" text={it} editable={editable} blockId={b.id} placeholder={['What did you notice?', 'What surprised you?', 'What will you try next?'][i] ?? 'A question'} onCommit={(t) => onText?.(b.id, t, i)} />
              <span className="bk-line" />
              <span className="bk-line" />
            </div>
          ))}
        </div>
      );
    case 'week':
      return (
        <div className={`bk-week${hl}`}>
          <Editable as="h3" className="bk-h3" text={b.title} editable={editable} blockId={b.id} placeholder="My week" onCommit={(t) => onText?.(b.id, t)} />
          {DAYS.map((d) => (
            <div key={d} className="bk-day">
              <span className="bk-day-name">{d}</span>
              <span className="bk-line" />
            </div>
          ))}
        </div>
      );
    case 'p':
      return <Editable as="p" className={`bk-p${hl}`} text={b.text} editable={editable} blockId={b.id} placeholder="Start writing…" onCommit={(t) => onText?.(b.id, t)} />;
    case 'h3':
      return <Editable as="h3" className={`bk-h3${hl}`} text={b.text} editable={editable} blockId={b.id} placeholder="Heading" onCommit={(t) => onText?.(b.id, t)} />;
    case 'quote':
      return (
        <blockquote className={`bk-quote${hl}`}>
          <Editable as="span" text={b.text} editable={editable} blockId={b.id} onCommit={(t) => onText?.(b.id, t)} />
        </blockquote>
      );
    case 'tip':
      return (
        <div className={`bk-tip${hl}`}>
          <Editable as="p" text={b.text} editable={editable} blockId={b.id} onCommit={(t) => onText?.(b.id, t)} />
        </div>
      );
    case 'list':
    case 'steps': {
      const L = b.type === 'steps' ? 'ol' : 'ul';
      return (
        <L className={`bk-${b.type}${hl}`}>
          {b.items.map((it, i) => (
            <Editable key={i} as="li" text={it} editable={editable} blockId={b.id} onCommit={(t) => onText?.(b.id, t, i)} />
          ))}
        </L>
      );
    }
    case 'journal':
      return (
        <div className={`bk-journal${hl}`}>
          <p className="bk-journal-label">{b.text}</p>
          {Array.from({ length: b.lines }, (_, i) => (
            <span key={i} className="bk-line" />
          ))}
        </div>
      );
  }
}

export function chapterQuote(ch: Chapter) {
  return ch.layout === 'quote' ? (ch.blocks.find((b) => b.type === 'quote') as Extract<Block, { type: 'quote' }> | undefined) : undefined;
}

export function OpenerView({ book, ch, index, editable, onTitle, onSummary }: { book: Book; ch: Chapter; index: number; editable?: boolean; onTitle?: (t: string) => void; onSummary?: (t: string) => void }) {
  const q = chapterQuote(ch);
  return (
    <div className={`bk-opener layout-${ch.layout}`}>
      <p className="bk-num">Chapter {String(index + 1).padStart(2, '0')}</p>
      <Editable as="h2" className="bk-h2" text={ch.title} editable={editable} placeholder="Chapter title" onCommit={onTitle} />
      <Editable as="p" className="bk-summary" text={ch.summary} editable={editable} placeholder="What this chapter is about" onCommit={onSummary} />
      <div className="bk-opener-art">{q ? <p className="bk-bigquote">“{q.text}”</p> : <Motif theme={book.theme} template={book.template} book={book} size={ch.layout === 'airy' ? 170 : 150} />}</div>
    </div>
  );
}

export function ChapterBody({ ch, editable, onText, highlight }: { ch: Chapter } & EditProps) {
  const q = chapterQuote(ch);
  return (
    <div className={`bk-body layout-${ch.layout}`}>
      {ch.blocks
        .filter((b) => b !== q)
        .map((b) => (
          <BlockView key={b.id} b={b} editable={editable} onText={onText} highlight={highlight} />
        ))}
    </div>
  );
}

export function BookCover({ book, width }: { book: Book; width: number }) {
  const assets = useStore((s) => s.assets);
  const photo = book.cover.photo ? assets[book.cover.photo.id] : undefined;
  return (
    <CoverArt
      layout={book.cover.layout}
      photo={photo}
      tint={book.cover.photo?.tint}
      title={book.title}
      subtitle={book.cover.layout || !(book.cover.concept === 'bigtype' || book.cover.concept === 'single') ? book.subtitle : undefined}
      author={book.author}
      theme={book.theme}
      concept={book.cover.concept}
      palette={book.cover.palette}
      seed={book.cover.seed}
      tweaks={book.cover.tweaks}
      width={width}
      bookStyle={book.style}
    />
  );
}

export function ContentsView({ book, pageOf }: { book: Book; pageOf?: (i: number) => number | undefined }) {
  return (
    <div className="bk-contents">
      <h2 className="bk-h2">Contents</h2>
      <ol>
        {book.chapters.map((c, i) => (
          <li key={c.id}>
            <span>{c.title}</span>
            <span className="bk-dots" />
            <span className="bk-pg">{pageOf?.(i) ?? ''}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function AboutView({ book }: { book: Book }) {
  return (
    <div className="bk-about">
      <Motif theme={book.theme} template={book.template} book={book} size={72} />
      <p className="bk-num">About the author</p>
      <h2 className="bk-h2">{book.author || 'Your name'}</h2>
      <p className="bk-p">Thank you for reading. This guide is a gift for my community — if it helped you, share it with a friend who is just starting out.</p>
      <div className="bk-tip">
        <p>Join my circle for new guides, live readings and a place to share your spreads.</p>
      </div>
    </div>
  );
}
