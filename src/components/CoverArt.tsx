import type * as React from 'react';
import { useId } from 'react';
import type { ConceptKey, CoverLayout, CoverTweaks, Palette, ThemeKey } from '../types';
import { CoverScene } from './CoverScene';
import { DISPLAY_FONTS, type BookStyle, type IllusStyle } from '../content/styles';

// Theme-driven covers in the "Pen & Riso" style: one ink line drawing, one fluo
// second ink printed slightly off-register, and a paper ground. The theme picks
// the motif; the concept picks the composition. Nothing here is a text-swap template.

type Motif = { fill: string[]; line: string[] };

const MOTIFS: Record<ThemeKey, Motif> = {
  tarot: {
    // The Sun and the Moon: a rayed sun, a crescent moon above it, two sparkles on the diagonal.
    fill: ['M44 42a13 13 0 100 26 13 13 0 000-26z', 'M76 13A13 13 0 0 0 76 39A7 13 0 0 1 76 13Z'],
    line: [
      'M44 42a13 13 0 100 26 13 13 0 000-26z',
      'M44.0 38.0L44.0 32.0M52.5 40.3L54.0 37.7M58.7 46.5L63.9 43.5M61.0 55.0L64.0 55.0M58.7 63.5L63.9 66.5M52.5 69.7L54.0 72.3M44.0 72.0L44.0 78.0M35.5 69.7L34.0 72.3M29.3 63.5L24.1 66.5M27.0 55.0L24.0 55.0M29.3 46.5L24.1 43.5M35.5 40.3L34.0 37.7',
      'M76 13A13 13 0 0 0 76 39A7 13 0 0 1 76 13Z',
      'M18 16l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8zM84 78l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z',
      'M88 56h.1M14 84h.1',
    ],
  },
  plants: {
    fill: ['M35 68h30l-4 22H39z', 'M50 58c-14-2-20-12-18-24 12 1 19 10 18 24z'],
    line: ['M33 68h34l-4 22H37z', 'M50 68V30', 'M50 56c-13-2-19-11-17-22 11 1 18 9 17 22z', 'M50 46c11-1 17-9 16-19-10 0-16 8-16 19z', 'M50 34c-3-6-2-11 2-15'],
  },
  baking: {
    fill: ['M18 70c0-20 14-30 32-30s32 10 32 30z'],
    line: ['M16 70c0-21 15-32 34-32s34 11 34 32z', 'M14 70h72', 'M36 50l6 8M48 46l6 8M60 50l6 8', 'M30 82c6 3 34 3 40 0'],
  },
  fitness: {
    fill: ['M22 70V56c12 0 20-6 26-14l10 12c8 4 18 6 22 8v8z'],
    line: ['M20 72V56c13 0 21-6 27-15l11 13c9 5 19 7 23 9 3 2 2 9-2 9z', 'M20 66h62', 'M44 47l4 3M48 43l4 3', 'M70 30a5 5 0 100 10 5 5 0 000-10z'],
  },
  money: {
    fill: ['M30 72a20 6 0 1040 0 20 6 0 10-40 0z', 'M30 60a20 6 0 1040 0 20 6 0 10-40 0z'],
    line: ['M30 60a20 6 0 1040 0 20 6 0 10-40 0z', 'M30 60v24c0 3 9 6 20 6s20-3 20-6V60', 'M30 72c0 3 9 6 20 6s20-3 20-6', 'M50 54V32', 'M50 40c-7 0-11-5-11-11 7 0 11 5 11 11zM50 36c6 0 10-4 10-10-6 0-10 4-10 10z'],
  },
  travel: {
    fill: ['M16 80l24-36 14 20 10-12 20 28z', 'M66 22a9 9 0 100 18 9 9 0 000-18z'],
    line: ['M14 80l25-37 15 21 10-13 22 29z', 'M66 21a10 10 0 100 20 10 10 0 000-20z', 'M33 54l6 4 5-4', 'M10 86h80'],
  },
  mind: {
    fill: ['M62 22a22 22 0 1022 26 18 18 0 01-22-26z', 'M24 70a10 10 0 0110-10 13 13 0 0124 2 8 8 0 010 16H32a8 8 0 01-8-8z'],
    line: ['M60 20a24 24 0 1026 28 19 19 0 01-26-28z', 'M22 72a10 10 0 0110-10 13 13 0 0124 2 8 8 0 010 16H30a8 8 0 01-8-8z', 'M26 28l2 4 4 2-4 2-2 4-2-4-4-2 4-2z'],
  },
  craft: {
    fill: ['M28 72l36-36 8 8-36 36-11 3z', 'M70 70a10 10 0 100 .1z'],
    line: ['M26 74l38-38 9 9-38 38-12 3z', 'M58 42l9 9', 'M26 74l9 9', 'M72 62a10 10 0 100 20 10 10 0 000-20z', 'M66 68c4 2 8 6 10 10M64 74c3 1 6 3 7 6', 'M62 82c-8 6-20 6-30 2'],
  },
  general: {
    fill: ['M16 32c12-4 24-2 34 6v44c-10-8-22-10-34-6z', 'M50 38c10-8 22-10 34-6v44c-12-4-24-2-34 6z'],
    line: ['M14 30c13-5 26-3 36 6 10-9 23-11 36-6v46c-13-5-26-3-36 6-10-9-23-11-36-6z', 'M50 36v46', 'M50 14l2 5 5 2-5 2-2 5-2-5-5-2 5-2z'],
  },
};

const PALETTES: Record<Palette, { bg: string; ink: string; second: string; soft: string; sub: string }> = {
  cream: { bg: '#FFFAF2', ink: '#1E1813', second: '#D4F25A', soft: '#D9EAEB', sub: '#5E4B3C' },
  night: { bg: '#1E1813', ink: '#F3EADB', second: '#D4F25A', soft: '#3A3027', sub: '#BCAD97' },
  aqua: { bg: '#D9EAEB', ink: '#1E1813', second: '#D4F25A', soft: '#FFFAF2', sub: '#3A3027' },
  kraft: { bg: '#CDB08C', ink: '#1E1813', second: '#FFFAF2', soft: '#E3D7C4', sub: '#3A3027' },
};

const LABEL_TAROT: Record<ConceptKey, string> = { night: 'Night sky', single: 'Single card', three: 'Three cards', sunmoon: 'Sun & moon', botanical: 'Botanical', bigtype: 'Big type' };
const LABEL_DEFAULT: Record<ConceptKey, string> = { night: 'Starry pattern', single: 'Single object', three: 'Three steps', sunmoon: 'Sunrise', botanical: 'Botanical', bigtype: 'Big type' };
export const conceptLabel = (t: ThemeKey, c: ConceptKey) => (t === 'tarot' ? LABEL_TAROT[c] : LABEL_DEFAULT[c]);
export const CONCEPTS: ConceptKey[] = ['night', 'single', 'three', 'sunmoon', 'botanical', 'bigtype'];
export const defaultPalette = (c: ConceptKey): Palette => (c === 'night' ? 'night' : c === 'sunmoon' ? 'aqua' : c === 'botanical' ? 'kraft' : 'cream');

const lum = (hex: string) => {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
/** The cover's ink, or its paper when the ink would vanish on this ground. */
const inkOn = (ground: string, ink: string, paper: string) => (Math.abs(lum(ground) - lum(ink)) > 0.35 ? ink : paper);

function rand(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function MotifSvg({ theme, ink, second, w, off = 2.2, illus = 'line', paper = '#FFFAF2', soft }: { theme: ThemeKey; ink: string; second: string; w: number; off?: number; illus?: IllusStyle; paper?: string; soft?: string }) {
  const m = MOTIFS[theme];
  const id = useId().replace(/:/g, '');
  if (illus === 'none') return null;
  if (illus === 'shapes' && theme === 'tarot') {
    // Geometric tarot: a solid sun, an ink crescent and one sparkle.
    return (
      <svg width={w} height={w} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="44" cy="55" r="16" fill={second} />
        <path d={m.fill[1]} fill={ink} />
        <path d={m.line[3]} fill={ink} />
      </svg>
    );
  }
  if (illus === 'shapes') {
    // Geometric: a sun, a horizon and a block — calm and abstract, not literal.
    return (
      <svg width={w} height={w} viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="44" r="28" fill={second} />
        <path d="M22 44 A28 28 0 0 1 78 44 Z" fill={ink} opacity={0.92} />
        <rect x="18" y="74" width="64" height="7" rx="3.5" fill={ink} />
        <circle cx="74" cy="22" r="5" fill={soft ?? paper} stroke={ink} strokeWidth={1.6} />
      </svg>
    );
  }
  if (illus === 'woodcut' && theme === 'tarot') {
    // Carved: solid ink sun and moon, paper-coloured gouges, filled sparkles.
    return (
      <svg width={w} height={w} viewBox="0 0 100 100" aria-hidden="true">
        <g fill={ink}>
          {m.fill.map((d, i) => (
            <path key={i} d={d} />
          ))}
          <path d={m.line[3]} />
        </g>
        <path d={m.line[1]} fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" />
        <g fill="none" stroke={paper} strokeWidth={1.3} strokeLinecap="round">
          <circle cx="44" cy="55" r="7.5" />
          <path d="M74 19A9 9 0 0 0 74 33" />
        </g>
        <circle cx="44" cy="55" r="3" fill={second} />
      </svg>
    );
  }
  if (illus === 'woodcut') {
    // Solid ink shapes with paper-coloured carving lines.
    return (
      <svg width={w} height={w} viewBox="0 0 100 100" aria-hidden="true">
        <g fill={ink}>
          {m.fill.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          {m.line.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g fill="none" stroke={second} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" transform="translate(50 50) scale(.86) translate(-50 -50)">
          {m.line.slice(1).map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </svg>
    );
  }
  if (illus === 'stamp') {
    // Riso stamp: halftone dots in the second ink, thick slightly-tilted ink line.
    return (
      <svg width={w} height={w} viewBox="0 0 100 100" aria-hidden="true">
        <defs>
          <pattern id={`dots-${id}`} width="4" height="4" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.25" fill={second} />
          </pattern>
        </defs>
        <g transform="rotate(-3 50 50)">
          <g transform={`translate(${off + 1} ${off + 1})`} fill={`url(#dots-${id})`}>
            {m.fill.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
          <g fill="none" stroke={ink} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round">
            {m.line.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        </g>
      </svg>
    );
  }
  return (
    <svg width={w} height={w} viewBox="0 0 100 100" aria-hidden="true">
      <g transform={`translate(${off} ${off})`} fill={second} stroke="none">
        {m.fill.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        {m.line.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}

function Stars({ seed, color, w, h, count = 14, top = 0 }: { seed: number; color: string; w: number; h: number; count?: number; top?: number }) {
  const r = rand(seed);
  const k = w / 280; // stars scale with the cover
  const n = w < 90 ? Math.round(count / 2) : count;
  const pts = Array.from({ length: n }, () => [6 * k + r() * (w - 12 * k), top + r() * (h - top - 8 * k), (0.6 + r() * 1.2) * k] as const);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', inset: 0 }} aria-hidden="true">
      {pts.map(([x, y, s], i) => (
        <path key={i} d={`M${x} ${y - 4 * s}l${s} ${3 * s} ${3 * s} ${s} -${3 * s} ${s} -${s} ${3 * s} -${s} -${3 * s} -${3 * s} -${s} ${3 * s} -${s}z`} fill={color} />
      ))}
    </svg>
  );
}

function Sprig({ color, flip, size }: { color: string; flip?: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 60 60" style={{ transform: flip ? 'scaleX(-1)' : undefined }} aria-hidden="true">
      <g fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round">
        <path d="M6 54C20 40 34 24 54 8" />
        <path d="M18 42c-8-2-11-8-10-14 7 1 11 7 10 14zM28 32c-1-8 3-13 9-15 1 7-3 12-9 15zM30 30c-8-1-12-6-12-12 7 0 12 5 12 12zM42 20c0-7 4-11 10-12 0 6-4 11-10 12z" />
      </g>
    </svg>
  );
}

/** An uploaded photo, cropped to fill. "Match theme" turns it into a two-ink duotone with an SVG filter. */
function PhotoPanel({ src, tint, dark, light }: { src: string; tint: boolean; dark: string; light: string }) {
  const id = useId().replace(/:/g, '');
  const ch = (hex: string) => {
    const n = parseInt(hex.slice(1, 7), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  };
  const [d, l] = [ch(dark), ch(light)];
  return (
    <svg width="100%" height="100%" style={{ display: 'block' }} aria-hidden="true">
      {tint && (
        <defs>
          <filter id={`duo-${id}`} colorInterpolationFilters="sRGB">
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
              <feFuncR type="table" tableValues={`${d[0]} ${l[0]}`} />
              <feFuncG type="table" tableValues={`${d[1]} ${l[1]}`} />
              <feFuncB type="table" tableValues={`${d[2]} ${l[2]}`} />
            </feComponentTransfer>
          </filter>
        </defs>
      )}
      <image href={src} x="0" y="0" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" filter={tint ? `url(#duo-${id})` : undefined} />
    </svg>
  );
}

export interface CoverProps {
  title: string;
  subtitle?: string;
  author?: string;
  theme: ThemeKey;
  concept: ConceptKey;
  palette: Palette;
  seed?: number;
  width?: number;
  className?: string;
  bookStyle?: BookStyle;
  tweaks?: CoverTweaks;
  /** Cover-editor layout. When set, the cover is an illustration or photo panel plus type. */
  layout?: CoverLayout;
  photo?: string;
  tint?: boolean;
}

const PAL_TO_COVER: Record<Palette, number> = { night: 0, cream: 1, kraft: 2, aqua: 3 };
export const coverVariantName = (st: BookStyle, p: Palette) => st.covers[PAL_TO_COVER[p]]?.name ?? 'Main';

export function CoverArt({ title, subtitle, author, theme, concept, palette, seed = 1, width = 280, className, bookStyle, tweaks = {}, layout, photo, tint }: CoverProps) {
  const c = bookStyle ? bookStyle.covers[PAL_TO_COVER[palette]] ?? bookStyle.covers[0] : PALETTES[palette];
  const illus: IllusStyle = tweaks.illus ?? (bookStyle ? (bookStyle.illus === 'none' ? 'line' : bookStyle.illus) : 'line');
  const display = tweaks.display ?? bookStyle?.display;
  const titleFont = display ? DISPLAY_FONTS[display].stack : 'var(--font-editorial)';
  const titleItalic = tweaks.italic ?? bookStyle?.displayItalic;
  const stars = tweaks.stars ?? 1;
  const tarot = theme === 'tarot';
  const h = Math.round(width * 1.414);
  const u = width / 100; // 1 unit = 1% of width
  const titleSize = (concept === 'bigtype' ? (title.length > 26 ? 13 : 15.5) * u : (title.length > 30 ? 9 : title.length > 20 ? 10.5 : 12) * u) * (tweaks.titleScale ?? 1);
  const center = tweaks.align === 'center' || concept === 'botanical';
  const base: React.CSSProperties = {
    width,
    height: h,
    background: c.bg,
    color: c.ink,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: Math.max(2, u * 1.2),
    flex: 'none',
    boxShadow: 'inset 0 0 0 1px rgba(30,24,19,.08)',
  };
  const titleEl = (
    <div
      style={{
        fontFamily: titleFont,
        fontStyle: (tweaks.italic === undefined && concept === 'bigtype') || titleItalic ? 'italic' : 'normal',
        fontWeight: display === 'syne' ? 700 : display === 'fraunces' ? 500 : 400,
        textAlign: center ? 'center' : 'left',
        fontSize: titleSize,
        lineHeight: 0.98,
        letterSpacing: -0.02 * titleSize,
        textWrap: 'balance' as never,
      }}
    >
      {title || 'Your title'}
    </div>
  );
  const sub = subtitle ? (
    <div style={{ fontFamily: 'var(--font-ui)', fontSize: 3.6 * u, lineHeight: 1.35, color: c.sub, marginTop: 3 * u, maxWidth: '85%', marginInline: center ? 'auto' : undefined, textAlign: center ? 'center' : 'left' }}>{subtitle}</div>
  ) : null;
  const by = author ? (
    <div style={{ textAlign: center ? 'center' : 'left', fontFamily: 'var(--font-mono)', fontSize: 3.4 * u, letterSpacing: 0.18 * 3.4 * u, textTransform: 'uppercase', color: c.ink }}>{author}</div>
  ) : null;
  const pad = 8 * u;

  if (layout) {
    const sceneInk = inkOn(c.soft, c.ink, c.bg);
    const image = (ratio: number) =>
      photo ? (
        <PhotoPanel src={photo} tint={!!tint} dark={lum(c.ink) < lum(c.bg) ? c.ink : c.bg} light={lum(c.ink) < lum(c.bg) ? c.bg : c.ink} />
      ) : (
        <CoverScene theme={theme} motif={MOTIFS[theme]} c={{ bg: c.soft, ink: sceneInk, second: c.second, soft: c.bg }} tech={illus} seed={seed} ratio={ratio} stars={stars} display={titleFont} />
      );
    const big = layout === 'type';
    const tSize = (big ? (title.length > 26 ? 13 : 15.5) : title.length > 30 ? 9 : title.length > 20 ? 10.5 : 12) * u * (tweaks.titleScale ?? 1);
    const ctr = tweaks.align === 'center' || (layout === 'arch' && tweaks.align !== 'left');
    const t = (color: string) => (
      <div style={{ fontFamily: titleFont, fontStyle: titleItalic || (big && tweaks.italic === undefined) ? 'italic' : 'normal', fontWeight: display === 'syne' ? 700 : display === 'fraunces' ? 500 : 400, fontSize: tSize, lineHeight: 0.98, letterSpacing: -0.02 * tSize, textWrap: 'balance' as never, textAlign: ctr ? 'center' : 'left', color }}>
        {title || 'Your title'}
      </div>
    );
    const st = (color: string) => (subtitle ? <div style={{ fontFamily: 'var(--font-ui)', fontSize: 3.6 * u, lineHeight: 1.35, color, marginTop: 3 * u, maxWidth: ctr ? undefined : '88%', textAlign: ctr ? 'center' : 'left' }}>{subtitle}</div> : null);
    const au = (color: string) => (author ? <div style={{ fontFamily: 'var(--font-mono)', fontSize: 3.4 * u, letterSpacing: 0.18 * 3.4 * u, textTransform: 'uppercase', color, textAlign: ctr ? 'center' : 'left' }}>{author}</div> : null);
    const hair = Math.max(1, 0.35 * u);
    let body: React.ReactNode;
    if (layout === 'top') {
      const ph = h * 0.58;
      body = (
        <>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: ph, borderBottom: `${hair}px solid ${c.ink}` }}>{image(ph / width)}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, top: ph + pad * 0.8 }}>{t(c.ink)}{st(c.sub)}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad * 0.8 }}>{au(c.ink)}</div>
        </>
      );
    } else if (layout === 'bottom') {
      const ph = h * 0.56;
      body = (
        <>
          <div style={{ position: 'absolute', left: pad, right: pad, top: pad }}>{t(c.ink)}{st(c.sub)}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, top: h - ph - pad * 1.6 }}>{au(c.ink)}</div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: ph, borderTop: `${hair}px solid ${c.ink}` }}>{image(ph / width)}</div>
        </>
      );
    } else if (layout === 'full') {
      body = (
        <>
          <div style={{ position: 'absolute', inset: 0, background: c.soft }} />
          <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: photo ? h : h * 0.7 }}>{image((photo ? h : h * 0.7) / width)}</div>
          <div style={{ position: 'absolute', left: pad * 0.7, right: pad * 0.7, bottom: pad * 0.7, background: c.bg, padding: `${5 * u}px ${6 * u}px`, borderRadius: 1.2 * u, display: 'flex', flexDirection: 'column', gap: 4 * u }}>
            <div>{t(c.ink)}{st(c.sub)}</div>
            {au(c.ink)}
          </div>
        </>
      );
    } else if (layout === 'arch') {
      const aw = 66 * u;
      const ah = 78 * u;
      body = (
        <>
          <div style={{ position: 'absolute', left: (width - aw) / 2 - 2 * u, top: 7 * u, width: aw + 4 * u, height: ah + 2 * u, borderRadius: `${(aw + 4 * u) / 2}px ${(aw + 4 * u) / 2}px ${1.5 * u}px ${1.5 * u}px`, border: `${hair}px solid ${c.ink}`, opacity: 0.6 }} />
          <div style={{ position: 'absolute', left: (width - aw) / 2, top: 9 * u, width: aw, height: ah, borderRadius: `${aw / 2}px ${aw / 2}px ${u}px ${u}px`, overflow: 'hidden' }}>{image(ah / aw)}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, top: 9 * u + ah + 6 * u }}>{t(c.ink)}{st(c.sub)}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad * 0.8 }}>{au(c.ink)}</div>
        </>
      );
    } else {
      body = (
        <>
          {stars !== 1 && <Stars seed={seed} color={c.second} w={width} h={h} count={Math.round(10 * stars)} top={h * 0.45} />}
          <div style={{ position: 'absolute', left: pad * 0.8, right: pad * 0.8, top: pad }}>{t(c.ink)}{st(c.sub)}</div>
          <div style={{ position: 'absolute', right: pad * 0.6, bottom: pad * 2.2 }}>
            <MotifSvg theme={theme} ink={c.ink} second={c.second} w={42 * u} illus={illus} paper={c.bg} soft={c.soft} />
          </div>
          <div style={{ position: 'absolute', left: pad * 0.8, bottom: pad * 2.4, height: hair, background: c.ink, opacity: 0.6, width: 40 * u }} />
          <div style={{ position: 'absolute', left: pad * 0.8, right: pad, bottom: pad }}>{au(c.ink)}</div>
        </>
      );
    }
    return (
      <div className={className} style={base} role="img" aria-label={`Cover: ${title}${author ? ' by ' + author : ''}`}>
        {body}
      </div>
    );
  }

  let art: React.ReactNode;
  switch (concept) {
    case 'night':
      art = (
        <>
          <Stars seed={seed} color={c.second} w={width} h={h} count={Math.round(22 * stars)} top={h * 0.26} />
          <div style={{ position: 'absolute', left: pad, right: pad, top: pad }}>{titleEl}{sub}</div>
          <div style={{ position: 'absolute', left: '50%', top: '56%', transform: 'translate(-50%,-50%)', width: 70 * u, height: 70 * u, borderRadius: '50%', border: `${Math.max(0.8, 0.4 * u)}px solid ${c.ink}`, opacity: 0.35 }} />
          <div style={{ position: 'absolute', left: '50%', top: '56%', transform: 'translate(-50%,-50%)', width: 82 * u, height: 82 * u, borderRadius: '50%', border: `${Math.max(0.8, 0.4 * u)}px dashed ${c.ink}`, opacity: 0.18 }} />
          <div style={{ position: 'absolute', left: '50%', top: '56%', transform: 'translate(-50%,-50%)' }}>
            <MotifSvg theme={theme} ink={c.ink} second={c.second} w={58 * u} illus={illus} paper={c.bg} soft={c.soft} />
          </div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad }}>{by}</div>
        </>
      );
      break;
    case 'single': {
      const stroke = Math.max(1.2, 0.8 * u);
      const ci = inkOn(c.soft, c.ink, c.bg);
      art = (
        <>
          {stars !== 1 && <Stars seed={seed} color={c.second} w={width} h={h} count={Math.round(10 * stars)} top={h * 0.2} />}
          <div style={{ position: 'absolute', left: pad, right: pad, top: pad }}>{titleEl}</div>
          <div style={{ position: 'absolute', left: '50%', top: '58%', transform: `translate(-50%,-50%) rotate(${tarot ? -2 : 0}deg)`, width: 58 * u, height: 84 * u, borderRadius: 3 * u, border: `${stroke}px solid ${ci}`, background: c.soft, display: 'grid', placeItems: 'center', boxShadow: tarot ? `${1.6 * u}px ${1.6 * u}px 0 ${c.second}` : undefined }}>
            {tarot && <div style={{ position: 'absolute', inset: 2.6 * u, border: `${Math.max(0.6, 0.35 * u)}px solid ${ci}`, borderRadius: 1.6 * u, opacity: 0.7 }} />}
            {tarot && <div style={{ position: 'absolute', top: 5 * u, left: 0, right: 0, textAlign: 'center', fontFamily: titleFont, fontSize: 5 * u, lineHeight: 1, color: ci }}>0</div>}
            <MotifSvg theme={theme} ink={ci} second={c.second} w={44 * u} illus={illus} paper={c.soft} soft={c.bg} />
            {tarot && <div style={{ position: 'absolute', bottom: 5.4 * u, left: 0, right: 0, textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: 2.6 * u, letterSpacing: 0.3 * 2.6 * u, color: ci }}>THE FOOL</div>}
          </div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad * 0.8 }}>{by}</div>
        </>
      );
      break;
    }
    case 'three':
      art = (
        <>
          {stars !== 1 && <Stars seed={seed} color={c.second} w={width} h={h} count={Math.round(10 * stars)} top={h * 0.3} />}
          <div style={{ position: 'absolute', left: pad, right: pad, top: pad }}>{titleEl}{sub}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, top: '50%', display: 'flex', gap: 3 * u, justifyContent: 'center' }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ position: 'relative', width: 24 * u, height: 36 * u, border: `${Math.max(1, 0.7 * u)}px solid ${inkOn(c.soft, c.ink, c.bg)}`, borderRadius: 2 * u, display: 'grid', placeItems: 'center', background: i === 1 ? c.second : c.soft, transform: `rotate(${(i - 1) * 6}deg) translateY(${i === 1 ? -2 * u : 0}px)` }}>
                <MotifSvg theme={theme} ink={inkOn(i === 1 ? c.second : c.soft, c.ink, c.bg)} second={i === 1 ? c.bg : c.second} w={20 * u} off={1.5} illus={illus} paper={i === 1 ? c.second : c.soft} soft={c.bg} />
                {tarot && <span style={{ position: 'absolute', bottom: 2.2 * u, left: 0, right: 0, textAlign: 'center', fontFamily: titleFont, fontSize: 3.6 * u, lineHeight: 1, color: inkOn(i === 1 ? c.second : c.soft, c.ink, c.bg) }}>{['I', 'II', 'III'][i]}</span>}
              </div>
            ))}
          </div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad }}>{by}</div>
        </>
      );
      break;
    case 'sunmoon':
      art = (
        <>
          {stars !== 1 && <Stars seed={seed} color={c.ink} w={width} h={h} count={Math.round(10 * stars)} />}
          <div style={{ position: 'absolute', left: '50%', top: '38%', transform: 'translate(-50%,-50%)', width: 74 * u, height: 74 * u, borderRadius: '50%', background: `linear-gradient(90deg, ${c.second} 50%, ${c.soft} 50%)`, border: `${Math.max(1.2, 0.8 * u)}px solid ${c.ink}` }} />
          <div style={{ position: 'absolute', left: '50%', top: '38%', transform: 'translate(-50%,-50%)' }}>
            <MotifSvg theme={theme} ink={inkOn(c.soft, c.ink, c.bg)} second={c.bg} w={40 * u} illus={illus} paper={c.soft} soft={c.bg} />
          </div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad * 2.1 }}>{titleEl}</div>
          <div style={{ position: 'absolute', left: pad, right: pad, bottom: pad * 0.9 }}>{by}</div>
        </>
      );
      break;
    case 'botanical':
      art = (
        <>
          <div style={{ position: 'absolute', inset: 5 * u, border: `${Math.max(1, 0.6 * u)}px solid ${c.ink}`, borderRadius: 2 * u }} />
          <div style={{ position: 'absolute', left: 6 * u, bottom: 6 * u }}><Sprig color={c.ink} size={30 * u} /></div>
          <div style={{ position: 'absolute', right: 6 * u, top: 6 * u, transform: 'rotate(180deg)' }}><Sprig color={c.ink} size={30 * u} /></div>
          <div style={{ position: 'absolute', left: '50%', top: '34%', transform: 'translate(-50%,-50%)' }}>
            <MotifSvg theme={theme} ink={c.ink} second={c.second} w={40 * u} illus={illus} paper={c.bg} soft={c.soft} />
          </div>
          <div style={{ position: 'absolute', left: pad * 1.4, right: pad * 1.4, top: '56%', textAlign: 'center' }}>{titleEl}</div>
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: pad * 1.3, display: 'flex', justifyContent: 'center' }}>{by}</div>
        </>
      );
      break;
    default: // bigtype
      art = (
        <>
          {stars !== 1 && <Stars seed={seed} color={c.second} w={width} h={h} count={Math.round(10 * stars)} top={h * 0.45} />}
          <div style={{ position: 'absolute', left: pad * 0.8, right: pad * 0.8, top: pad }}>{titleEl}</div>
          <div style={{ position: 'absolute', right: pad * 0.6, bottom: pad * 2.2 }}>
            <MotifSvg theme={theme} ink={c.ink} second={c.second} w={42 * u} illus={illus} paper={c.bg} soft={c.soft} />
          </div>
          <div style={{ position: 'absolute', left: pad * 0.8, right: pad, bottom: pad * 2.4, height: 1, background: c.ink, opacity: 0.6, width: 40 * u }} />
          <div style={{ position: 'absolute', left: pad * 0.8, right: pad, bottom: pad }}>{by}</div>
        </>
      );
  }

  return (
    <div className={className} style={base} role="img" aria-label={`Cover: ${title}${author ? ' by ' + author : ''}`}>
      {art}
    </div>
  );
}
