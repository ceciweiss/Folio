import type { CoverLayout, CoverTweaks, Palette } from '../types';

// Reads a "Change one thing" request and turns it into concrete cover parameters.
// No model behind it: a small vocabulary, in English and Spanish, where every phrase
// maps to one parameter. What it understood is reported back in the version label.

export type Lock = { title: boolean; art: boolean; colours: boolean };
export type AskResult = {
  palette?: Palette;
  layout?: CoverLayout;
  tweaks: CoverTweaks;
  changed: string[]; // human labels, in order
  touches: Array<keyof Lock>; // which locks the request needs
};

type Rule = { re: RegExp; lock: keyof Lock; group: string; label: string; apply: (r: AskResult, cur: CoverTweaks, palette: Palette) => void };

const RULES: Rule[] = [
  // Colours
  { re: /contrast|contraste/, lock: 'colours', group: 'palette', label: 'More contrast', apply: (r, _t, p) => (r.palette = p === 'night' ? 'cream' : 'night') },
  { re: /mystic|místic|mistic|dark|night|moody|oscur|noche/, lock: 'colours', group: 'palette', label: 'Darker colours', apply: (r) => (r.palette = 'night') },
  { re: /bright|\blight|fresh|clar[oa]|lumin/, lock: 'colours', group: 'palette', label: 'Brighter colours', apply: (r) => (r.palette = 'cream') },
  { re: /calm|soft|blue|aqua|suave|tranquil/, lock: 'colours', group: 'palette', label: 'Softer colours', apply: (r) => (r.palette = 'aqua') },
  { re: /warm|earth|brown|kraft|cálid|calid|terros/, lock: 'colours', group: 'palette', label: 'Warmer colours', apply: (r) => (r.palette = 'kraft') },
  // Title lettering
  { re: /(bigger|larger|huge|más grande|mas grande|grande).{0,12}(title|título|titulo|type|letter)|(title|título|titulo).{0,12}(bigger|larger|grande)/, lock: 'title', group: 'size', label: 'Bigger title', apply: (r, t) => (r.tweaks.titleScale = Math.min(1.35, (t.titleScale ?? 1) * 1.18)) },
  { re: /(smaller|subtle|quieter|más chico|mas chico|chico|pequeñ).{0,12}(title|título|titulo|type|letter)|(title|título|titulo).{0,12}(smaller|chico)/, lock: 'title', group: 'size', label: 'Smaller title', apply: (r, t) => (r.tweaks.titleScale = Math.max(0.7, (t.titleScale ?? 1) * 0.85)) },
  { re: /\bserif|classic|elegant|clásic|clasic|elegan/, lock: 'title', group: 'face', label: 'Classic serif title', apply: (r) => ((r.tweaks.display = 'cormorant'), (r.tweaks.italic = false)) },
  { re: /modern|\bsans\b/, lock: 'title', group: 'face', label: 'Modern title', apply: (r) => ((r.tweaks.display = 'syne'), (r.tweaks.italic = false)) },
  { re: /bold|heavy|strong|fuerte|negrita/, lock: 'title', group: 'face', label: 'Bolder title', apply: (r) => ((r.tweaks.display = 'archivo'), (r.tweaks.italic = false)) },
  { re: /italic|itálic|cursiv/, lock: 'title', group: 'Italic title', label: 'Italic title', apply: (r) => (r.tweaks.italic = true) },
  { re: /cent(er|re|rado)|middle/, lock: 'title', group: 'align', label: 'Centred title', apply: (r) => (r.tweaks.align = 'center') },
  { re: /\bleft\b|izquierda/, lock: 'title', group: 'align', label: 'Left-aligned title', apply: (r) => (r.tweaks.align = 'left') },
  // Illustration
  { re: /woodcut|engrav|carved|grabado|xilograf/, lock: 'art', group: 'illus', label: 'Woodcut illustration', apply: (r) => (r.tweaks.illus = 'woodcut') },
  { re: /stamp|riso|halftone|sello|trama/, lock: 'art', group: 'illus', label: 'Stamp illustration', apply: (r) => (r.tweaks.illus = 'stamp') },
  { re: /shapes|geometric|abstract|geométric/, lock: 'art', group: 'illus', label: 'Geometric illustration', apply: (r) => (r.tweaks.illus = 'shapes') },
  { re: /line art|hand.?drawn|sketch|\bpen\b|línea|linea|a mano/, lock: 'art', group: 'illus', label: 'Line illustration', apply: (r) => (r.tweaks.illus = 'line') },
  { re: /more stars|starr|sparkl|más estrellas|mas estrellas|estrellad|brillos/, lock: 'art', group: 'stars', label: 'More stars', apply: (r, t) => (r.tweaks.stars = Math.min(3, (t.stars ?? 1) * 1.8)) },
  { re: /(fewer|less|no) stars|menos estrellas|sin estrellas|minimal|simple|cleaner|limpi/, lock: 'art', group: 'stars', label: 'Quieter background', apply: (r) => (r.tweaks.stars = 0.3) },
  // Layout
  { re: /image (on )?top|picture (on )?top|imagen arriba/, lock: 'art', group: 'layout', label: 'Image on top', apply: (r) => (r.layout = 'top') },
  { re: /image (at the )?bottom|picture (at the )?bottom|imagen abajo/, lock: 'art', group: 'layout', label: 'Image at the bottom', apply: (r) => (r.layout = 'bottom') },
  { re: /full (image|bleed|page|photo)|bigger (image|illustration|picture)|imagen completa|más imagen/, lock: 'art', group: 'layout', label: 'Full image', apply: (r) => (r.layout = 'full') },
  { re: /arch|window|arco|ventana/, lock: 'art', group: 'layout', label: 'Arch window', apply: (r) => (r.layout = 'arch') },
  { re: /big type|typograph|tipogr|letras grandes|no (illustration|image|drawing|art)|type only|text only|sin (ilustraci|dibujo|imagen)|solo texto/, lock: 'art', group: 'layout', label: 'Type only', apply: (r) => (r.layout = 'type') },
];

/** Applies every phrase found in the request. Returns null when nothing was understood. */
export function readCoverAsk(ask: string, cur: { palette: Palette; tweaks?: CoverTweaks }): AskResult | null {
  const q = ask.toLowerCase().normalize('NFC');
  if (!q.trim()) return null;
  const base = cur.tweaks ?? {};
  const r: AskResult = { tweaks: { ...base }, changed: [], touches: [] };
  const groups = new Set<string>();
  for (const rule of RULES) {
    if (!rule.re.test(q)) continue;
    // One palette and one composition per request: the first match wins.
    const group = rule.group;
    if (groups.has(group)) continue;
    groups.add(group);
    rule.apply(r, base, cur.palette);
    r.changed.push(rule.label);
    if (!r.touches.includes(rule.lock)) r.touches.push(rule.lock);
  }
  return r.changed.length ? r : null;
}
