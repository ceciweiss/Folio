import type * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Block, Book } from '../types';
import { AboutView, BlockView, BookCover, BookCtx, ContentsView, OpenerView, applyBookAttrs, chapterQuote } from '../components/BookView';

export const PAGE_W = 420;
export const PAGE_H = 594;

export type PageSpec =
  | { kind: 'cover' }
  | { kind: 'contents' }
  | { kind: 'opener'; ch: number }
  | { kind: 'body'; ch: number; blocks: Block[] }
  | { kind: 'about' };

export interface Paged {
  pages: PageSpec[];
  chapterStart: number[]; // page number (1-based) of each chapter opener
}

/** Splits the book into fixed-size pages by measuring real rendered blocks. */
export async function paginate(book: Book, opts: { includeCover: boolean; aboutPage: boolean }): Promise<Paged> {
  try {
    await (document as Document & { fonts?: FontFaceSet }).fonts?.ready;
  } catch {
    /* fonts API unavailable */
  }
  const host = document.createElement('div');
  host.className = 'book measure-host';
  applyBookAttrs(host, book);
  host.innerHTML = `<div class="page"><div class="page-inner"><div class="bk-body"></div></div></div>`;
  document.body.appendChild(host);
  const inner = host.querySelector('.page-inner') as HTMLElement;
  const body = host.querySelector('.bk-body') as HTMLElement;

  const pages: PageSpec[] = [];
  const chapterStart: number[] = [];
  if (opts.includeCover) pages.push({ kind: 'cover' });
  pages.push({ kind: 'contents' });

  book.chapters.forEach((ch, ci) => {
    pages.push({ kind: 'opener', ch: ci });
    chapterStart.push(pages.length);
    const q = chapterQuote(ch);
    const blocks = ch.blocks.filter((b) => b !== q);
    body.className = `bk-body layout-${ch.layout}`;
    body.innerHTML = '';
    let cur: Block[] = [];
    for (const b of blocks) {
      if (b.type === 'pagebreak') {
        if (cur.length) pages.push({ kind: 'body', ch: ci, blocks: cur });
        body.innerHTML = '';
        cur = [];
        continue;
      }
      const wrap = document.createElement('div');
      wrap.innerHTML = renderToStaticMarkup(<BlockView b={b} />);
      const el = wrap.firstElementChild as HTMLElement;
      body.appendChild(el);
      if (body.scrollHeight > inner.clientHeight && cur.length > 0) {
        pages.push({ kind: 'body', ch: ci, blocks: cur });
        body.innerHTML = '';
        body.appendChild(el);
        cur = [b];
      } else {
        cur.push(b);
      }
    }
    if (cur.length) pages.push({ kind: 'body', ch: ci, blocks: cur });
  });
  if (opts.aboutPage) pages.push({ kind: 'about' });
  host.remove();
  return { pages, chapterStart };
}

export function PageView({ book, spec, n, paged }: { book: Book; spec: PageSpec; n: number; paged?: Paged }) {
  if (spec.kind === 'cover') {
    return (
      <div className="page page-cover">
        <BookCover book={book} width={PAGE_W} />
      </div>
    );
  }
  let content: React.ReactNode = null;
  if (spec.kind === 'contents') content = <ContentsView book={book} pageOf={(i) => paged?.chapterStart[i]} />;
  if (spec.kind === 'opener') content = <OpenerView book={book} ch={book.chapters[spec.ch]} index={spec.ch} />;
  if (spec.kind === 'body') {
    const ch = book.chapters[spec.ch];
    content = (
      <div className={`bk-body layout-${ch.layout}`}>
        {spec.blocks.map((b) => (
          <BlockView key={b.id} b={b} />
        ))}
      </div>
    );
  }
  if (spec.kind === 'about') content = <AboutView book={book} />;
  const running = spec.kind === 'body' ? book.chapters[spec.ch].title : spec.kind === 'opener' ? '' : book.title;
  return (
    <BookCtx.Provider value={book}>
      <div className={`page page-${spec.kind}`}>
        {running && spec.kind === 'body' && <p className="page-running">{running}</p>}
        <div className="page-inner">{content}</div>
        <p className="page-no">{n}</p>
      </div>
    </BookCtx.Provider>
  );
}
