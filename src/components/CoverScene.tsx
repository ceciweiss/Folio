import type * as React from 'react';
import { useId } from 'react';
import type { ThemeKey } from '../types';
import type { IllusStyle } from '../content/styles';

// The cover illustration, drawn in the browser. No stock images and no image model:
// a small set of theme elements (for tarot: sun, moon, cards, sprigs, sparkles) placed
// by a seed, in one of three compositions, inked in the book style's technique.
// "New illustration" changes the seed, so every version is a new drawing.

export type SceneColors = { bg: string; ink: string; second: string; soft: string };
type Motif = { fill: string[]; line: string[] };
type Tech = Exclude<IllusStyle, 'none'>;

function rand(seed: number) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r}C${x + r * 0.12} ${y - r * 0.12} ${x + r * 0.12} ${y - r * 0.12} ${x + r} ${y}C${x + r * 0.12} ${y + r * 0.12} ${x + r * 0.12} ${y + r * 0.12} ${x} ${y + r}C${x - r * 0.12} ${y + r * 0.12} ${x - r * 0.12} ${y + r * 0.12} ${x - r} ${y}C${x - r * 0.12} ${y - r * 0.12} ${x - r * 0.12} ${y - r * 0.12} ${x} ${y - r}Z`;

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** A crescent opening to the right, centred on (x, y). */
const crescent = (x: number, y: number, r: number) => `M${x} ${y - r}A${r} ${r} 0 0 0 ${x} ${y + r}A${r * 0.55} ${r} 0 0 1 ${x} ${y - r}Z`;

export function CoverScene({
  theme,
  motif,
  c,
  tech: techIn,
  seed,
  ratio,
  stars = 1,
  display,
}: {
  theme: ThemeKey;
  motif: Motif;
  c: SceneColors;
  tech: IllusStyle;
  seed: number;
  ratio: number; // height / width of the panel
  stars?: number;
  display: string; // font stack for numerals
}) {
  const id = useId().replace(/:/g, '');
  const tech: Tech = techIn === 'none' ? 'line' : techIn;
  const W = 200;
  const H = Math.round(200 * ratio);
  const r = rand(seed);
  const m = Math.min(W, H);
  const cx = W / 2;
  const cy = H / 2;
  const comp = seed % 3;
  const sw = tech === 'stamp' ? 2.6 : tech === 'woodcut' ? 2 : 1.6;

  // Fill for a solid shape in this technique.
  const fillOf = (accent: boolean) =>
    tech === 'woodcut' ? `url(#hatch-${id})` : tech === 'stamp' ? `url(#dots-${id})` : tech === 'shapes' ? (accent ? c.second : c.ink) : 'none';
  const outline = tech === 'shapes' ? 'none' : c.ink;
  const off = tech === 'shapes' ? 0 : 2.4;

  const shape = (d: string, key: string, accent = true) => (
    <g key={key}>
      {off > 0 && <path d={d} fill={c.second} transform={`translate(${off} ${off})`} />}
      <path d={d} fill={fillOf(accent)} stroke={outline} strokeWidth={sw} strokeLinejoin="round" />
    </g>
  );

  const sun = (x: number, y: number, R: number, key: string) => {
    const rays: string[] = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + r() * 0.04;
      const r1 = R * 1.25;
      const r2 = R * (k % 2 ? 1.6 : 1.95);
      rays.push(`M${x + r1 * Math.cos(a)} ${y + r1 * Math.sin(a)}L${x + r2 * Math.cos(a)} ${y + r2 * Math.sin(a)}`);
    }
    return (
      <g key={key}>
        {shape(circle(x, y, R), key + 'd')}
        <path d={rays.join('')} stroke={tech === 'shapes' ? c.second : c.ink} strokeWidth={tech === 'shapes' ? 3 : sw} strokeLinecap="round" />
        {tech !== 'shapes' && <path d={circle(x, y, R * 0.55)} fill="none" stroke={c.ink} strokeWidth={sw * 0.6} strokeDasharray="1 3" strokeLinecap="round" />}
      </g>
    );
  };

  const moon = (x: number, y: number, R: number, rot: number, key: string) => (
    <g key={key} transform={`rotate(${rot} ${x} ${y})`}>
      {shape(crescent(x, y, R), key + 'c', false)}
    </g>
  );

  const card = (x: number, y: number, w: number, rot: number, numeral: string, key: string, glyph: 'sun' | 'moon' | 'star') => {
    const h = w * 1.6;
    const ink = c.ink;
    return (
      <g key={key} transform={`rotate(${rot} ${x} ${y})`}>
        <rect x={x - w / 2 + 3} y={y - h / 2 + 3} width={w} height={h} rx={w * 0.08} fill={c.second} />
        <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx={w * 0.08} fill={tech === 'shapes' ? c.bg : c.soft} stroke={ink} strokeWidth={sw} />
        {<rect x={x - w / 2 + w * 0.09} y={y - h / 2 + w * 0.09} width={w * 0.82} height={h - w * 0.18} rx={w * 0.04} fill="none" stroke={ink} strokeWidth={sw * 0.5} />}
        <text x={x} y={y - h / 2 + w * 0.3} textAnchor="middle" fontFamily={display} fontSize={w * 0.17} fill={ink}>
          {numeral}
        </text>
        {glyph === 'sun' && <path d={circle(x, y + w * 0.05, w * 0.2)} fill={tech === 'shapes' ? c.second : 'none'} stroke={ink} strokeWidth={sw * 0.8} />}
        {glyph === 'sun' && tech !== 'shapes' && <path d={circle(x, y + w * 0.05, w * 0.3)} fill="none" stroke={ink} strokeWidth={sw * 0.5} strokeDasharray="1.5 2.5" />}
        {glyph === 'moon' && <path d={crescent(x - w * 0.04, y + w * 0.05, w * 0.24)} fill={tech === 'shapes' ? ink : 'none'} stroke={ink} strokeWidth={sw * 0.8} />}
        {glyph === 'star' && <path d={sparkle(x, y + w * 0.05, w * 0.26)} fill={ink} />}
        <path d={`M${x - w * 0.22} ${y + h / 2 - w * 0.24}h${w * 0.44}`} stroke={ink} strokeWidth={sw * 0.6} strokeLinecap="round" />
      </g>
    );
  };

  const sprig = (x: number, y: number, s: number, rot: number, key: string) => {
    const leaves: string[] = [];
    for (let k = 0; k < 5; k++) {
      const t = 0.2 + k * 0.17;
      const px = x + Math.cos(rot) * s * t;
      const py = y + Math.sin(rot) * s * t;
      const side = k % 2 ? 1 : -1;
      const a = rot + side * 0.9;
      const lx = px + Math.cos(a) * s * 0.22;
      const ly = py + Math.sin(a) * s * 0.22;
      const nx = Math.cos(a + Math.PI / 2) * s * 0.06;
      const ny = Math.sin(a + Math.PI / 2) * s * 0.06;
      leaves.push(`M${px} ${py}Q${(px + lx) / 2 + nx} ${(py + ly) / 2 + ny} ${lx} ${ly}Q${(px + lx) / 2 - nx} ${(py + ly) / 2 - ny} ${px} ${py}Z`);
    }
    return (
      <g key={key}>
        <path d={`M${x} ${y}Q${x + Math.cos(rot - 0.2) * s * 0.5} ${y + Math.sin(rot - 0.2) * s * 0.5} ${x + Math.cos(rot) * s} ${y + Math.sin(rot) * s}`} fill="none" stroke={c.ink} strokeWidth={sw} strokeLinecap="round" />
        <path d={leaves.join('')} fill={tech === 'shapes' ? c.ink : tech === 'line' ? c.second : fillOf(false)} stroke={tech === 'shapes' ? 'none' : c.ink} strokeWidth={sw * 0.8} strokeLinejoin="round" />
      </g>
    );
  };

  // Background: engraving sunburst and scattered sparkles.
  const bx = cx;
  const by = comp === 1 ? cy * 0.9 : cy * 0.78;
  const burst: string[] = [];
  for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    burst.push(`M${bx + Math.cos(a) * m * 0.2} ${by + Math.sin(a) * m * 0.2}L${bx + Math.cos(a) * m * 1.2} ${by + Math.sin(a) * m * 1.2}`);
  }
  const sparkles: React.ReactNode[] = [];
  const n = Math.round(9 * stars);
  for (let k = 0; k < n; k++) {
    const x = 8 + r() * (W - 16);
    const y = 8 + r() * (H - 16);
    if (Math.hypot(x - cx, y - cy) < m * 0.28) continue;
    sparkles.push(<path key={`s${k}`} d={sparkle(x, y, 2 + r() * 4)} fill={k % 3 ? c.ink : c.second} />);
  }

  let main: React.ReactNode[];
  if (theme === 'tarot') {
    const j = () => (r() - 0.5) * 6;
    if (comp === 0) {
      // Sun over a three-card spread.
      const cw = m * 0.24;
      main = [
        sun(cx + j(), H * 0.3, m * 0.12, 'sun'),
        moon(cx + m * 0.3, H * 0.2, m * 0.07, -20, 'moon'),
        card(cx - cw * 1.05, H * 0.7, cw, -12 + j(), 'I', 'c1', 'moon'),
        card(cx + cw * 1.05, H * 0.7, cw, 12 + j(), 'III', 'c3', 'star'),
        card(cx, H * 0.66, cw, j() * 0.3, 'II', 'c2', 'sun'),
        sprig(W * 0.06, H * 0.98, m * 0.4, -1.1, 'sp1'),
      ];
    } else if (comp === 1) {
      // One large card held between the sun and the moon.
      const cw = m * 0.34;
      main = [
        sun(cx - m * 0.33, H * 0.3, m * 0.09, 'sun'),
        moon(cx + m * 0.34, H * 0.3, m * 0.11, 10, 'moon'),
        card(cx, H * 0.56, cw, -4 + j(), '0', 'c0', 'sun'),
        sprig(W * 0.02, H * 0.92, m * 0.42, -0.7, 'sp1'),
        sprig(W * 0.98, H * 0.92, m * 0.42, -2.45, 'sp2'),
      ];
    } else {
      // A big crescent cradling the sun, two cards leaning in.
      const cw = m * 0.2;
      main = [
        moon(cx, H * 0.42, m * 0.3, -90 + j(), 'moon'),
        sun(cx, H * 0.38, m * 0.1, 'sun'),
        card(W * 0.18, H * 0.8, cw, -18 + j(), 'XVII', 'c1', 'star'),
        card(W * 0.82, H * 0.8, cw, 18 + j(), 'XVIII', 'c2', 'moon'),
        sprig(cx - m * 0.05, H * 1.02, m * 0.32, -1.9, 'sp1'),
      ];
    }
  } else {
    // Other themes: the theme's own motif, drawn large, with sprigs.
    const s = (m * 0.62) / 100;
    const tx = cx - 50 * s;
    const ty = by - 50 * s;
    main = [
      <g key="motif" transform={`translate(${tx} ${ty}) scale(${s})`}>
        {tech !== 'shapes' && (
          <g transform="translate(2.4 2.4)" fill={c.second}>
            {motif.fill.map((d, i) => (
              <path key={i} d={d} />
            ))}
          </g>
        )}
        <g fill={tech === 'shapes' ? c.second : fillOf(true)} stroke={outline} strokeWidth={sw / s} strokeLinejoin="round">
          {motif.fill.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
        <g fill="none" stroke={c.ink} strokeWidth={sw / s} strokeLinecap="round" strokeLinejoin="round">
          {motif.line.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>
      </g>,
      comp !== 1 ? sprig(W * 0.04, H * 0.98, m * 0.4, -1.1, 'sp1') : sprig(W * 0.96, H * 0.98, m * 0.4, -2.0, 'sp2'),
    ];
  }

  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" style={{ display: 'block', background: c.bg }}>
      <defs>
        <pattern id={`hatch-${id}`} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V3" stroke={c.ink} strokeWidth="1" />
        </pattern>
        <pattern id={`dots-${id}`} width="3.2" height="3.2" patternUnits="userSpaceOnUse">
          <circle cx="1.6" cy="1.6" r="1" fill={c.ink} />
        </pattern>
      </defs>
      {tech !== 'shapes' && <path d={burst.join('')} stroke={c.ink} strokeWidth={0.5} opacity={0.14} />}
      {tech === 'shapes' && <path d={circle(bx, by, m * 0.42)} fill={c.soft} opacity={0.7} />}
      {sparkles}
      {main}
    </svg>
  );
}
