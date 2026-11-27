import { useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, StepActions } from '../components/ui';
import { BookCover, ChapterBody, ContentsView, OpenerView, AboutView, bookAttrs } from '../components/BookView';
import { exportEpub, exportPdf, exportStory, slugify } from '../lib/export';
import { go, resetAll, toast, useStore } from '../store';

function readerLink(title: string) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/read?b=${slugify(title)}`;
}

async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast('Couldn’t copy automatically — select the text and copy it.');
  }
}

export function Share() {
  const book = useStore((s) => s.book)!;
  const settings = useStore((s) => s.exportSettings);
  const brief = useStore((s) => s.brief);
  const storyRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = readerLink(book.title);
  const caption = `I made you something. “${book.title}” — ${book.subtitle.charAt(0).toLowerCase() + book.subtitle.slice(1)}. It’s free for my community: tap the link in my bio to read it.`;
  const msg = `${book.title} — a free guide I made for you: ${link}`;

  async function dl(kind: 'pdf' | 'epub' | 'story') {
    setBusy(kind);
    try {
      if (kind === 'story' && storyRef.current) await exportStory(storyRef.current, book);
      else if (kind === 'pdf') await exportPdf(book, settings);
      else await exportEpub(book, settings);
      toast(kind === 'story' ? 'Story image downloaded' : `${kind.toUpperCase()} downloaded`);
    } catch {
      toast('That download didn’t work. Try again in a moment.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <main className="screen share" id="main">
      <section className="sh-cover">
        <div className="sh-book">
          <BookCover book={book} width={300} />
        </div>
      </section>
      <section className="sh-main">
        <h1 className="display-l">
          Your book is <em>out in the world.</em>
        </h1>
        <p className="lede">
          {settings.format.toUpperCase()} downloaded. Readers can open the link without an account.
        </p>

        <div className="link-field">
          <Icon name="link" size={18} />
          <input readOnly value={link} aria-label="Share link" onFocus={(e) => e.target.select()} />
          <Button size="sm" icon={copied ? 'check' : 'copy'} className={copied ? 'copied' : ''} onClick={() => { copy(link, 'Link'); setCopied(true); window.setTimeout(() => setCopied(false), 1800); }}>
            {copied ? 'Copied' : 'Copy link'}
          </Button>
        </div>

        <div className="share-row">
          <a className="btn btn-secondary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer">
            <Icon name="chat" size={16} /> <span>WhatsApp</span>
          </a>
          <a className="btn btn-secondary btn-sm" href={`mailto:?subject=${encodeURIComponent(book.title)}&body=${encodeURIComponent(msg)}`}>
            <Icon name="mail" size={16} /> <span>Email</span>
          </a>
          <Button variant="secondary" size="sm" icon="eye" onClick={() => go('read')}>
            Open reader view
          </Button>
          <Button variant="secondary" size="sm" icon="download" loading={busy === settings.format} onClick={() => dl(settings.format)}>
            Download {settings.format.toUpperCase()} again
          </Button>
          <Button variant="ghost" size="sm" icon="download" loading={busy === (settings.format === 'pdf' ? 'epub' : 'pdf')} onClick={() => dl(settings.format === 'pdf' ? 'epub' : 'pdf')}>
            {settings.format === 'pdf' ? 'EPUB' : 'PDF'} too
          </Button>
        </div>

        <div className="card launch">
          <div className="launch-head">
            <div>
              <p className="overline">Launch kit</p>
              <p className="card-title">Announce it to your community</p>
            </div>
          </div>
          <div className="launch-body">
            <div className="story-wrap">
              <div className="story" ref={storyRef} data-template={book.template}>
                <p className="story-kicker">New · free for my community</p>
                <BookCover book={book} width={150} />
                <p className="story-title">{book.title}</p>
                <p className="story-cta">Link in bio ↑</p>
              </div>
            </div>
            <div className="launch-text">
              <p className="field-label">Caption</p>
              <p className="caption-box">{caption}</p>
              <div className="actions">
                <Button size="sm" variant="secondary" icon="copy" onClick={() => copy(caption, 'Caption')}>
                  Copy caption
                </Button>
                <Button size="sm" icon="story" loading={busy === 'story'} onClick={() => dl('story')}>
                  Download story image
                </Button>
              </div>
            </div>
          </div>
        </div>

      </section>
      <StepActions onBack={() => go('editor')} backLabel="Keep editing">
        <Button
          size="lg"
          variant="secondary"
          onClick={() => {
            resetAll();
            go('welcome');
          }}
        >
          Start a new book
        </Button>
      </StepActions>
    </main>
  );
}

export function Reader() {
  const book = useStore((s) => s.book);
  if (!book)
    return (
      <main className="screen reader-empty" id="main">
        <h1 className="h1">This book isn’t on this device</h1>
        <p className="lede">Shared books live in the browser that made them.</p>
        <Button onClick={() => go('start')}>
          Make a book
        </Button>
      </main>
    );
  return (
    <main className="reader" id="main">
      <header className="reader-bar">
        <span className="logo small">Folio</span>
        <span className="mono muted">Shared with you by {book.author || 'the author'}</span>
        <span className="grow" />
        <Button size="sm" variant="secondary" icon="download" onClick={() => exportPdf(book, { includeCover: true, aboutPage: true })}>
          Download PDF
        </Button>
        <Button size="sm" variant="ghost" onClick={() => go('share')}>
          Back to Folio
        </Button>
      </header>
      <div className="reader-book book" {...bookAttrs(book)}>
        <div className="reader-cover">
          <BookCover book={book} width={340} />
        </div>
        <div className="reader-page">
          <ContentsView book={book} />
        </div>
        {book.chapters.map((c, i) => (
          <article className="reader-page" key={c.id}>
            <OpenerView book={book} ch={c} index={i} />
            <ChapterBody ch={c} />
          </article>
        ))}
        <div className="reader-page">
          <AboutView book={book} />
        </div>
      </div>
    </main>
  );
}
