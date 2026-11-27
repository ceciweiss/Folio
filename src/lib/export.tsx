import type * as React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import type { Block, Book } from '../types';
import { PAGE_H, PAGE_W, PageView, paginate } from './pages';
import { BookCover, applyBookAttrs } from '../components/BookView';

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || 'my-book';

type DownloadsNs = { save: (o: { filename: string; data: Blob | Uint8Array | string }) => Promise<unknown> };
let downloadsNs: Promise<DownloadsNs | null> | null = null;

/** Inside the Claude artifact viewer, files go through its downloads capability. Everywhere else (Vercel), a normal download link. */
function hostDownloads(): Promise<DownloadsNs | null> {
  const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude;
  if (!c?.use) return Promise.resolve(null);
  downloadsNs ??= c.use('downloads').then((d) => (d as DownloadsNs) ?? null, () => null);
  return downloadsNs;
}

export async function downloadBlob(blob: Blob, name: string) {
  const host = await hostDownloads();
  if (host) {
    try {
      await host.save({ filename: name, data: blob });
    } catch {
      await host.save({ filename: name, data: new Uint8Array(await blob.arrayBuffer()) });
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Mounts React content off-screen, waits for paint, returns the host + cleanup. */
async function mountOffscreen(node: React.ReactNode, book: Book) {
  const host = document.createElement('div');
  host.className = 'book render-host';
  applyBookAttrs(host, book);
  document.body.appendChild(host);
  const root = createRoot(host);
  flushSync(() => root.render(node));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { host, done: () => { root.unmount(); host.remove(); } };
}

type Progress = (done: number, total: number) => void;

export async function exportPdf(book: Book, opts: { includeCover: boolean; aboutPage: boolean }, onProgress?: Progress) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const paged = await paginate(book, opts);
  const { host, done } = await mountOffscreen(
    <>
      {paged.pages.map((p, i) => (
        <PageView key={i} book={book} spec={p} n={i + 1} paged={paged} />
      ))}
    </>,
    book,
  );
  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: [PAGE_W, PAGE_H], compress: true });
    const els = Array.from(host.querySelectorAll<HTMLElement>('.page'));
    for (let i = 0; i < els.length; i++) {
      const canvas = await html2canvas(els[i], { scale: 2, backgroundColor: null, useCORS: true, logging: false });
      if (i > 0) pdf.addPage([PAGE_W, PAGE_H], 'portrait');
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, PAGE_W, PAGE_H);
      onProgress?.(i + 1, els.length);
    }
    pdf.setProperties({ title: book.title, author: book.author, creator: 'Folio' });
    const blob = pdf.output('blob');
    await downloadBlob(blob, `${slugify(book.title)}.pdf`);
    return { pages: els.length, bytes: blob.size };
  } finally {
    done();
  }
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function blockXhtml(b: Block) {
  switch (b.type) {
    case 'p':
      return `<p>${esc(b.text)}</p>`;
    case 'h3':
      return `<h3>${esc(b.text)}</h3>`;
    case 'quote':
      return `<blockquote><p>${esc(b.text)}</p></blockquote>`;
    case 'tip':
      return `<aside class="tip"><p>${esc(b.text)}</p></aside>`;
    case 'list':
      return `<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
    case 'steps':
      return `<ol>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ol>`;
    case 'journal':
      return `<aside class="journal"><p>${esc(b.text)}</p>${'<hr/>'.repeat(b.lines)}</aside>`;
    case 'pagebreak':
      return '';
    case 'image':
      return b.src ? `<figure><img src="${b.src}" alt="${esc(b.caption)}" style="max-width:100%"/>${b.caption ? `<figcaption>${esc(b.caption)}</figcaption>` : ''}</figure>` : '';
    case 'bigquote':
      return `<blockquote><p>${esc(b.text)}</p></blockquote>`;
    case 'checklist':
      return `${b.title ? `<h3>${esc(b.title)}</h3>` : ''}<ul>${b.items.filter(Boolean).map((i) => `<li>☐ ${esc(i)}</li>`).join('')}</ul>`;
    case 'questions':
      return b.items.filter(Boolean).map((q) => `<p><strong>${esc(q)}</strong></p><hr/><hr/>`).join('');
    case 'week':
      return `${b.title ? `<h3>${esc(b.title)}</h3>` : ''}${['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => `<p>${d}</p><hr/>`).join('')}`;
  }
}

const xhtml = (title: string, body: string) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en"><head><meta charset="utf-8"/><title>${esc(title)}</title><link rel="stylesheet" href="style.css"/></head><body>${body}</body></html>`;

export async function exportEpub(book: Book, opts: { includeCover: boolean; aboutPage: boolean }, onProgress?: Progress) {
  const [{ default: JSZip }, { default: html2canvas }] = await Promise.all([import('jszip'), import('html2canvas')]);
  const zip = new JSZip();
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });
  zip.file('META-INF/container.xml', `<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`);
  zip.file('OEBPS/style.css', `body{font-family:Georgia,serif;line-height:1.55;margin:5%}h1,h2{font-weight:normal;line-height:1.1}p.num{font-family:monospace;font-size:.75em;letter-spacing:.2em;text-transform:uppercase}blockquote{font-style:italic;font-size:1.3em;margin:1.2em 0}aside{background:#F3EADB;padding:.8em 1em;border-radius:6px;margin:1em 0}hr{border:0;border-bottom:1px solid #BCAD97;margin:1.2em 0}`);

  const items: string[] = [];
  const spine: string[] = [];
  if (opts.includeCover) {
    const { host, done } = await mountOffscreen(<div className="page page-cover"><BookCover book={book} width={PAGE_W} /></div>, book);
    try {
      const canvas = await html2canvas(host.firstElementChild as HTMLElement, { scale: 2, logging: false });
      const data = canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
      zip.file('OEBPS/cover.jpg', data, { base64: true });
    } finally {
      done();
    }
    zip.file('OEBPS/cover.xhtml', xhtml('Cover', `<div style="text-align:center"><img src="cover.jpg" alt="${esc(book.title)}" style="max-width:100%;height:auto"/></div>`));
    items.push(`<item id="cover-image" href="cover.jpg" media-type="image/jpeg" properties="cover-image"/>`, `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="cover"/>`);
  }
  onProgress?.(1, book.chapters.length + 2);
  book.chapters.forEach((c, i) => {
    const id = `ch${i + 1}`;
    zip.file(`OEBPS/${id}.xhtml`, xhtml(c.title, `<section epub:type="chapter"><p class="num">Chapter ${i + 1}</p><h2>${esc(c.title)}</h2><p><em>${esc(c.summary)}</em></p>${c.blocks.map(blockXhtml).join('')}</section>`));
    items.push(`<item id="${id}" href="${id}.xhtml" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="${id}"/>`);
    onProgress?.(i + 2, book.chapters.length + 2);
  });
  if (opts.aboutPage) {
    zip.file('OEBPS/about.xhtml', xhtml('About the author', `<h2>About ${esc(book.author || 'the author')}</h2><p>Thank you for reading. This guide is a gift for my community — if it helped you, share it with a friend who is just starting out.</p>`));
    items.push(`<item id="about" href="about.xhtml" media-type="application/xhtml+xml"/>`);
    spine.push(`<itemref idref="about"/>`);
  }
  zip.file('OEBPS/nav.xhtml', xhtml('Contents', `<nav epub:type="toc"><h2>Contents</h2><ol>${book.chapters.map((c, i) => `<li><a href="ch${i + 1}.xhtml">${esc(c.title)}</a></li>`).join('')}</ol></nav>`));
  const uidv = `urn:uuid:${crypto.randomUUID?.() ?? Date.now()}`;
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">${uidv}</dc:identifier><dc:title>${esc(book.title)}</dc:title><dc:creator>${esc(book.author || 'Folio author')}</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="css" href="style.css" media-type="text/css"/>${items.join('')}</manifest><spine>${spine.join('')}</spine></package>`,
  );
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
  await downloadBlob(blob, `${slugify(book.title)}.epub`);
  onProgress?.(book.chapters.length + 2, book.chapters.length + 2);
  return { pages: book.chapters.length, bytes: blob.size };
}

/** Instagram-story sized announcement image (1080×1920). */
export async function exportStory(el: HTMLElement, book: Book) {
  const { default: html2canvas } = await import('html2canvas');
  const canvas = await html2canvas(el, { scale: 1080 / el.offsetWidth, logging: false, backgroundColor: null });
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
  if (blob) await downloadBlob(blob, `${slugify(book.title)}-story.png`);
}
