import { useEffect, useState } from 'react';
import { FailureLab, Toast, TopBar } from './components/Shell';
import { getState, go, routeFromHash, useStore } from './store';
import type { Route } from './types';
import { Start } from './screens/Start';
import { Questions } from './screens/Questions';
import { Title } from './screens/Title';
import { Outline } from './screens/Outline';
import { Generating } from './screens/Generating';
import { Editor } from './screens/Editor';
import { Cover } from './screens/Cover';
import { Export } from './screens/Export';
import { Share, Reader } from './screens/Share';
import { Landing } from './screens/Landing';

// Screens that need earlier steps done. If someone lands on them directly
// (refresh, shared URL), we send them to the furthest step that makes sense.
function guard(r: Route): Route {
  const s = getState();
  const hasBrief = !!(s.brief.prompt.trim() || s.brief.file);
  const hasBook = !!s.book && s.book.chapters.length > 0;
  if (['questions', 'title'].includes(r) && !hasBrief) return 'start';
  if (r === 'outline' && (!hasBrief || !s.plan.length)) return hasBrief ? 'title' : 'start';
  if (r === 'generating' && (!s.plan.length || !hasBrief)) return 'start';
  if (['editor', 'cover', 'export', 'share'].includes(r) && !hasBook) return s.plan.length ? 'outline' : 'start';
  return r;
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => guard(routeFromHash()));
  const theme = useStore((s) => s.theme);

  useEffect(() => {
    const on = () => {
      const r = routeFromHash();
      const g = guard(r);
      if (g !== r) go(g);
      setRoute(g);
    };
    window.addEventListener('hashchange', on);
    if (!window.location.hash || guard(routeFromHash()) !== routeFromHash()) go(route);
    return () => window.removeEventListener('hashchange', on);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const names: Record<Route, string> = { welcome: 'Turn what you know into a book', start: 'Describe your idea', questions: 'A few questions', title: 'Pick a title', outline: 'The plan', generating: 'Writing', editor: 'Your book', cover: 'Cover', export: 'Preview & export', share: 'Share', read: 'Reader' };
    document.title = `${names[route]} · Folio`;
  }, [route]);

  if (route === 'read') return (<><Reader /><Toast /></>);
  if (route === 'welcome') return (<><Landing /><Toast /></>);

  return (
    <div className="app">
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          const m = document.getElementById('main');
          m?.setAttribute('tabindex', '-1');
          m?.focus();
        }}
      >
        Skip to content
      </a>
      <TopBar route={route} />
      {route === 'start' && <Start />}
      {route === 'questions' && <Questions />}
      {route === 'title' && <Title />}
      {route === 'outline' && <Outline />}
      {route === 'generating' && <Generating />}
      {route === 'editor' && <Editor />}
      {route === 'cover' && <Cover />}
      {route === 'export' && <Export />}
      {route === 'share' && <Share />}
      <Toast />
      <FailureLab />
    </div>
  );
}
