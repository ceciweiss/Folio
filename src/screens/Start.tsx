import { useMemo, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Button, IconButton, OptionCard, StepActions } from '../components/ui';
import { analyze, needsQuestions, THEME_LABEL } from '../content/analyze';
import { extractText, synthesize } from '../content/digest';
import { go, setState, toast, useStore } from '../store';
import type { Involvement, UploadedFile } from '../types';

const ACCEPT = ['txt', 'md', 'docx', 'pdf'];

const INVOLVEMENT: Array<{ key: Involvement; title: string; text: string }> = [
  { key: 'intact', title: 'Keep it intact', text: 'Only layout and design. Your words stay as written.' },
  { key: 'reorganize', title: 'Reorganize', text: 'Order and structure it. Keep your voice.' },
  { key: 'develop', title: 'Summarize & develop', text: 'Fill the gaps and expand your ideas.' },
];

type SR = { start: () => void; stop: () => void; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; lang: string; interimResults: boolean };

export function Start() {
  const brief = useStore((s) => s.brief);
  const sim = useStore((s) => s.sim);
  const book = useStore((s) => s.book);
  const [fileError, setFileError] = useState<{ name: string; reason: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [readProgress, setReadProgress] = useState<{ read: number; total: number } | null>(null);
  const [listening, setListening] = useState(false);
  const [touched, setTouched] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const lastFile = useRef<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<SR | null>(null);
  const a = useMemo(() => analyze(brief), [brief]);
  const canGo = brief.prompt.trim().length > 0 || !!brief.file;

  const setBrief = (p: Partial<typeof brief>) => setState((s) => ({ brief: { ...s.brief, ...p } }));

  async function onFile(f: File) {
    setFileError(null);
    setPasting(false);
    lastFile.current = f;
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    setReading(true);
    setReadProgress(null);
    try {
      await new Promise((r) => setTimeout(r, 500));
      if (sim.upload) {
        setState((s) => ({ sim: { ...s.sim, upload: false } }));
        throw new Error('We couldn’t read it. It may be scanned or protected. Your idea is safe.');
      }
      if (ext === 'doc' || ext === 'rtf') throw new Error('Save it as .docx or PDF and try again. Your idea is safe.');
      if (!ACCEPT.includes(ext)) throw new Error('We can read .docx, .pdf, .txt and .md. Your idea is safe.');
      if (f.size > 60 * 1024 * 1024) throw new Error('This file is over 60 MB. Try a shorter version, or paste the text.');
      const x = await extractText(f, (read, total) => setReadProgress({ read, total }));
      const digest = synthesize(x);
      if (digest.words < 40) throw new Error('We couldn’t find text in it. It may be scanned or protected. Your idea is safe.');
      setBrief({ file: { name: f.name, size: f.size, words: digest.words, pages: digest.pages, text: x.text.slice(0, 4000), digest } });
    } catch (e) {
      const msg = e instanceof Error && e.message.length > 20 ? e.message : 'We couldn’t read it. It may be scanned or protected. Your idea is safe.';
      setFileError({ name: f.name, reason: msg });
    } finally {
      setReading(false);
    }
  }

  function usePasted(text: string) {
    const digest = synthesize({ text, headings: Array.from(text.matchAll(/^#{1,3}\s+(.+)$/gm)).map((m) => m[1]), pages: 1, pagesRead: 1 });
    setBrief({ file: { name: 'Pasted notes', size: text.length, words: digest.words, pages: Math.max(1, Math.round(digest.words / 350)), text: text.slice(0, 4000), digest } });
  }

  function toggleVoice() {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) return toast('Voice input isn’t available in this browser. Typing works just as well.');
    if (listening) return recRef.current?.stop();
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (e) => {
      const t = Array.from(e.results).map((r) => r[0].transcript).join(' ');
      setBrief({ prompt: (brief.prompt ? brief.prompt + ' ' : '') + t });
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => {
      setListening(false);
      toast('We couldn’t hear you. Check the microphone permission, or type instead.');
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  function next() {
    setTouched(true);
    if (!canGo) return;
    const analysis = analyze(brief);
    setState({ analysis, titleRound: 0, plan: [] });
    go(needsQuestions(analysis, brief) ? 'questions' : 'title');
  }

  const understood: Array<[string, string | null]> = [
    ['Topic', a.topic ? a.topic.toLowerCase() : null],
    ['Audience', a.audience ? (/^(Total|Complete|Your|Beginners)/.test(a.audience) ? a.audience.toLowerCase() : a.audience) : null],
    ['Theme', brief.prompt || brief.file ? (a.tone ? `${THEME_LABEL[a.theme].toLowerCase()}, ${a.tone.toLowerCase()}` : THEME_LABEL[a.theme].toLowerCase()) : null],
    ['Goal', a.goal ? a.goal.toLowerCase() : null],
  ];
  const hasInput = !!(brief.prompt.trim() || brief.file);

  return (
    <main className="screen start" id="main">
      <h1 className="h1">Describe your idea</h1>

      <div className={`prompt ${touched && !canGo ? 'is-error' : ''}`}>
        <label htmlFor="idea" className="sr-only">
          Describe your book: topic, who it’s for, and what readers should get from it
        </label>
        <textarea
          id="idea"
          rows={3}
          value={brief.prompt}
          placeholder="e.g. A short beginner’s guide to tarot for my Instagram community: how to read one card a day for a week."
          onChange={(e) => setBrief({ prompt: e.target.value, answers: {}, skipped: [] })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) next();
          }}
          aria-invalid={touched && !canGo}
          aria-describedby={touched && !canGo ? 'idea-error' : undefined}
        />
        <div className="prompt-bar">
          <input
            ref={fileRef}
            type="file"
            hidden
            accept=".txt,.md,.docx,.doc,.pdf,.rtf"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onFile(f);
              e.target.value = '';
            }}
          />
          <IconButton icon="mic" label={listening ? 'Stop listening' : 'Describe it by voice'} variant="secondary" size="sm" onClick={toggleVoice} aria-pressed={listening} className={listening ? 'is-listening' : ''} />
          <Button variant="secondary" size="sm" iconRight="clip" onClick={() => fileRef.current?.click()} disabled={reading}>
            Add files
          </Button>
          {listening && <span className="prompt-hint">Listening… tap the mic to stop</span>}
        </div>
      </div>
      {touched && !canGo && (
        <p className="field-error" id="idea-error">
          Describe your book or add your notes.
        </p>
      )}

      <div className={`understood ${hasInput ? '' : 'is-empty'}`} aria-live="polite">
        <span className="understood-label">We understood:</span>
        {understood.map(([k, v]) =>
            v ? (
              <span key={k} className="u-tag">
                {k} · {v}
              </span>
            ) : (
              <span key={k} className="u-tag is-missing">
                {k} · not yet
              </span>
            ),
          )}
      </div>

      {(brief.file || reading || fileError || pasting) && (
        <section className="material" aria-labelledby="material-label">
          <p className="overline" id="material-label">
            Material
          </p>
          {reading && (
            <div className="file-row is-loading">
              <span className="file-ic">
                <span className="btn-spinner" aria-hidden="true" />
              </span>
              <span className="file-name">{readProgress ? `Reading page ${readProgress.read} of ${readProgress.total}…` : 'Reading your file…'}</span>
            </div>
          )}
          {fileError && (
            <div className="file-row is-error" role="alert">
              <div className="file-row-top">
                <span className="file-ic">
                  <Icon name="alert" size={16} />
                </span>
                <span className="file-name">
                  {fileError.name}
                  <span className="file-reason">{fileError.reason}</span>
                </span>
                <IconButton icon="x" label="Dismiss" onClick={() => setFileError(null)} />
              </div>
              <div className="file-row-actions">
                <Button size="sm" onClick={() => lastFile.current && onFile(lastFile.current)}>
                  Try again
                </Button>
                <Button size="sm" variant="secondary" onClick={() => { setFileError(null); setPasting(true); }}>
                  Paste the text instead
                </Button>
                <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()}>
                  Choose another file
                </Button>
              </div>
            </div>
          )}
          {pasting && (
            <div className="paste-box">
              <label htmlFor="paste" className="field-label">
                Paste your notes
              </label>
              <textarea id="paste" className="input textarea" rows={6} autoFocus value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Paste text from your document, posts or transcript" />
              <div className="row">
                <Button
                  size="sm"
                  disabled={!pasted.trim()}
                  onClick={() => {
                    usePasted(pasted);
                    setPasting(false);
                    setPasted('');
                  }}
                >
                  Use this text
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setPasting(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {brief.file && (
            <>
              <div className="file-row">
                <span className="file-ic">
                  <Icon name="book" size={16} />
                </span>
                <span className="file-name">
                  {brief.file.name}
                  <span className="file-meta mono">
                    {brief.file.pages.toLocaleString()} {brief.file.pages === 1 ? 'page' : 'pages'} · {brief.file.words.toLocaleString()} words
                    {brief.file.digest ? ` · ${brief.file.digest.sections.length} sections` : ''}
                    {brief.file.digest?.truncated ? ` · read the first ${brief.file.digest.pagesRead}` : ''}
                  </span>
                  {brief.file.digest && (
                    <span className="file-found">
                      {brief.file.digest.sections.slice(0, 4).map((x) => x.title).join(' · ')}
                      {brief.file.digest.sections.length > 4 ? ` · +${brief.file.digest.sections.length - 4}` : ''}
                    </span>
                  )}
                </span>
                <IconButton icon="x" label={`Remove ${brief.file.name}`} onClick={() => setBrief({ file: null })} />
              </div>
              <fieldset className="involvement">
                <legend>How much should the AI change your material?</legend>
                <div className="option-row">
                  {INVOLVEMENT.map((o) => (
                    <OptionCard key={o.key} name="involvement" selected={brief.involvement === o.key} onSelect={() => setBrief({ involvement: o.key })} title={o.title} text={o.text} />
                  ))}
                </div>
              </fieldset>
            </>
          )}
        </section>
      )}

      <StepActions onBack={() => go('welcome')}>
        <Button size="lg" onClick={next} disabled={reading}>
          Continue
        </Button>
      </StepActions>
    </main>
  );
}
