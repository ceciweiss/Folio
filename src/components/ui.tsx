import type * as React from 'react';
import { Icon } from './Icon';
import type { SourceTag } from '../types';

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  iconRight?: string;
  loading?: boolean;
};

export function Button({ variant = 'primary', size = 'md', icon, iconRight, loading, children, className = '', ...rest }: BtnProps) {
  return (
    <button className={`btn btn-${variant} btn-${size} ${loading ? 'is-loading' : ''} ${className}`} {...rest} aria-busy={loading || undefined}>
      {loading ? <span className="btn-spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      {children && <span>{children}</span>}
      {iconRight && !loading && <Icon name={iconRight} size={size === 'sm' ? 16 : 18} />}
    </button>
  );
}

export function IconButton({ icon, label, variant = 'ghost', size = 'md', className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { icon: string; label: string; variant?: 'ghost' | 'secondary' | 'primary'; size?: 'sm' | 'md' }) {
  return (
    <button className={`icon-btn icon-btn-${variant} icon-btn-${size} ${className}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={size === 'sm' ? 16 : 18} />
    </button>
  );
}

export function Chip({ selected, children, icon, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; icon?: string }) {
  return (
    <button className={`chip ${selected ? 'is-selected' : ''}`} aria-pressed={selected} {...rest}>
      {selected ? <Icon name="check" size={14} stroke={2.2} /> : icon ? <Icon name={icon} size={14} /> : null}
      <span>{children}</span>
    </button>
  );
}

const TAG_TONE: Record<string, string> = {
  'Your words': 'ink',
  'From your notes': 'aqua',
  Mixed: 'aqua',
  Expanded: 'fluo',
  New: 'fluo',
  'To fill': 'amber',
  'AI draft': 'plain',
};

export function SourceTagEl({ source }: { source: SourceTag }) {
  return <span className={`tag tag-${TAG_TONE[source] ?? 'plain'}`}>{source}</span>;
}

export function Tag({ children, tone = 'plain', dashed }: { children: React.ReactNode; tone?: 'plain' | 'fluo' | 'aqua' | 'ink' | 'amber'; dashed?: boolean }) {
  return <span className={`tag tag-${tone} ${dashed ? 'tag-dashed' : ''}`}>{children}</span>;
}

export function Overline({ children }: { children: React.ReactNode }) {
  return <p className="overline">{children}</p>;
}

export function Callout({ tone, title, children, icon, actions }: { tone: 'safeguard' | 'error' | 'success' | 'neutral'; title?: string; children?: React.ReactNode; icon?: string; actions?: React.ReactNode }) {
  const ic = icon ?? (tone === 'error' ? 'alert' : tone === 'success' ? 'check' : tone === 'safeguard' ? 'sparkle' : 'info');
  return (
    <div className={`callout callout-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="callout-icon">
        <Icon name={ic} size={18} />
      </span>
      <div className="callout-body">
        {title && <p className="callout-title">{title}</p>}
        {children && <div className="callout-text">{children}</div>}
        {actions && <div className="callout-actions">{actions}</div>}
      </div>
    </div>
  );
}

export function Checkbox({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; hint?: string }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="check-box" aria-hidden="true">
        <Icon name="check" size={14} stroke={2.6} />
      </span>
      <span className="check-label">
        {label}
        {hint && <span className="check-hint">{hint}</span>}
      </span>
    </label>
  );
}

export function OptionCard({ selected, onSelect, title, text, name, icon }: { selected: boolean; onSelect: () => void; title: string; text: string; name: string; icon?: string }) {
  return (
    <label className={`option ${selected ? 'is-selected' : ''}`}>
      <input type="radio" name={name} checked={selected} onChange={onSelect} />
      <span className="radio-dot" aria-hidden="true" />
      <span className="option-body">
        <span className="option-title">
          {icon && <Icon name={icon} size={16} />}
          {title}
        </span>
        <span className="option-text">{text}</span>
      </span>
    </label>
  );
}

/** Brand loader: a pen line drawing itself, with the second ink following. */
export function PenLoader({ size = 56 }: { size?: number }) {
  return (
    <svg className="pen-loader" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path className="pl-second" d="M10 44c8-18 18-26 26-22s2 18-6 18-6-14 8-20 18 2 18 2" />
      <path className="pl-ink" d="M8 42c8-18 18-26 26-22s2 18-6 18-6-14 8-20 18 2 18 2" />
    </svg>
  );
}

/** Footer for every step: Back always on the left, the main action always on the right. */
export function StepActions({ onBack, backLabel = 'Back', children }: { onBack?: () => void; backLabel?: string; children?: React.ReactNode }) {
  return (
    <div className="step-actions">
      {onBack ? (
        <Button variant="ghost" size="lg" icon="arrow-left" onClick={onBack} className="step-back">
          {backLabel}
        </Button>
      ) : (
        <span />
      )}
      <div className="step-actions-right">{children}</div>
    </div>
  );
}

/** Generation loader: the "Ink first, then pages" drawing — an open book in one
 *  continuous line, with a loop at the bottom and a fountain pen. It draws itself;
 *  the lime second ink follows a beat behind, slightly off-register. */
const BOOK_LINE =
  'M4 296 C70 304 140 292 178 266 L178 128 C140 112 82 116 38 136 C34 180 42 222 40 262 C92 248 146 250 178 266 ' +
  'C212 250 268 248 320 264 C318 222 324 178 318 136 C276 116 216 112 178 128 L178 266 ' +
  'C200 292 236 300 250 282 C262 264 236 254 234 272 C232 294 318 300 380 288';

export function BookLoader({ size = 150 }: { size?: number }) {
  // Two books in the same spot, slightly off-register: ink draws first, lime catches up.
  return (
    <svg className="book-loader" width={size} height={size * 0.62} viewBox="-6 100 404 216" aria-hidden="true">
      <path className="bl-lime" d={BOOK_LINE} pathLength={1} transform="translate(10 8)" />
      <path className="bl-ink" d={BOOK_LINE} pathLength={1} />
    </svg>
  );
}
