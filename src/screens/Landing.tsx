import { Button } from '../components/ui';
import { CoverArt } from '../components/CoverArt';
import { go, setState, useStore } from '../store';

const STEPS = [
  { n: '1', title: 'Describe it', text: 'A sentence, or your notes.' },
  { n: '2', title: 'Watch it take shape', text: 'Chapters, layout and a cover for your topic.' },
  { n: '3', title: 'Make it yours', text: 'Edit anything, then download or share.' },
];

/** Step 0: what Folio does, in one screen. No sign-up, no feature tour. */
export function Landing() {
  const book = useStore((s) => s.book);
  const theme = useStore((s) => s.theme);
  return (
    <div className="landing">
      <header className="landing-bar">
        <span className="logo">Folio</span>
        <div className="row">
          <button className="icon-btn icon-btn-ghost icon-btn-md" aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => setState({ theme: theme === 'dark' ? 'light' : 'dark' })}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d={theme === 'dark' ? 'M12 16a4 4 0 100-8 4 4 0 000 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' : 'M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z'} />
            </svg>
          </button>
          {book && (
            <Button variant="ghost" size="sm" onClick={() => go('editor')}>
              My book
            </Button>
          )}
        </div>
      </header>

      <main className="landing-main" id="main">
        <section className="landing-copy">
          <h1 className="display-l">
            Make your ebook <em>in minutes.</em>
          </h1>
          <p className="lede">From one idea. No writing or design skills needed.</p>
          <div className="actions">
            <Button size="lg" onClick={() => go('start')}>
              Start your book
            </Button>
          </div>
        </section>

        <section className="landing-art" aria-hidden="true">
          <div className="fan">
            <div><CoverArt title="Plants That Stay Alive" author="Sam Ortiz" theme="plants" concept="botanical" palette="kraft" seed={2} width={190} /></div>
            <div><CoverArt title="Your First Week with Tarot" author="Lu Moreno" theme="tarot" concept="night" palette="night" seed={3} width={230} /></div>
            <div><CoverArt title="Sourdough Sundays" author="Ana Ruiz" theme="baking" concept="bigtype" palette="aqua" seed={5} width={190} /></div>
          </div>
        </section>
      </main>

      <ol className="landing-steps" aria-label="How it works">
        {STEPS.map((s) => (
          <li key={s.n}>
            <span className="ls-n mono">{s.n}</span>
            <div>
              <p className="ls-title">{s.title}</p>
              <p className="ls-text">{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
