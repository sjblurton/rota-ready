import type { CSSProperties } from 'react';

export type MarkColors = {
  tile: string;
  body: string;
  snout: string;
  ink: string;
  accent: string;
  paper: string;
  primary: string;
};

export const cssVarColors: MarkColors = {
  tile: 'var(--brand-tile)',
  body: 'var(--brand-body)',
  snout: 'var(--brand-snout)',
  ink: 'var(--brand-ink)',
  accent: 'var(--brand-accent)',
  paper: 'var(--brand-paper)',
  primary: 'var(--primary)',
};

const f = (color: string): CSSProperties => ({ fill: color });
const s = (color: string, width: number): CSSProperties => ({
  fill: 'none',
  stroke: color,
  strokeWidth: width,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
});

function WarmMark({ c }: { c: MarkColors }) {
  return (
    <>
      <rect width="64" height="64" rx="16" style={f(c.tile)} />
      <circle cx="17" cy="17" r="5" style={f(c.body)} />
      <circle cx="47" cy="17" r="5" style={f(c.body)} />
      <rect x="9" y="15" width="46" height="40" rx="17" style={f(c.body)} />
      <rect x="16" y="33" width="32" height="22" rx="11" style={f(c.snout)} />
      <ellipse cx="26.5" cy="39.5" rx="2.6" ry="3.2" style={f(c.ink)} />
      <ellipse cx="37.5" cy="39.5" rx="2.6" ry="3.2" style={f(c.ink)} />
      <circle cx="22" cy="27.5" r="2.4" style={f(c.ink)} />
      <circle cx="42" cy="27.5" r="2.4" style={f(c.ink)} />
    </>
  );
}

function StillMark({ c }: { c: MarkColors }) {
  return (
    <>
      <rect width="64" height="64" rx="16" style={f(c.tile)} />
      <path
        d="M8 45 C8 35 14 31 23 31 H37 V25 C37 22 39 20 42 20 H53 C57 20 59 23 59 27 V39 C59 43 57 45 53 45 Z"
        style={s(c.body, 4.4)}
      />
      <path d="M17 45 V52 M46 45 V52" style={s(c.body, 4.4)} />
      <circle cx="42.5" cy="16" r="3.6" style={f(c.body)} />
      <circle cx="50" cy="28" r="2.3" style={f(c.body)} />
      <circle cx="55.5" cy="24.5" r="1.7" style={f(c.accent)} />
    </>
  );
}

function PerchMark({ c }: { c: MarkColors }) {
  return (
    <>
      <rect width="64" height="64" rx="16" style={f(c.tile)} />
      <rect x="6" y="32" width="38" height="22" rx="11" style={f(c.body)} />
      <rect x="32" y="26" width="26" height="26" rx="10" style={f(c.body)} />
      <rect x="44" y="35" width="14" height="17" rx="7" style={f(c.snout)} />
      <ellipse cx="54" cy="39" rx="1.7" ry="2.2" style={f(c.ink)} />
      <circle cx="36" cy="26" r="3.4" style={f(c.body)} />
      <path d="M38.5 34 q3 -3.2 6 0" style={s(c.ink, 2.8)} />
      <path d="M12 54 v3 M34 54 v3" style={s(c.body, 4)} />
      <g transform="rotate(-9 44 17)">
        <rect x="33" y="5" width="22" height="19" rx="3.5" style={f(c.paper)} />
        <path d="M33 8.5 a3.5 3.5 0 0 1 3.5 -3.5 h15 a3.5 3.5 0 0 1 3.5 3.5 v5 h-22 z" style={f(c.accent)} />
        <circle cx="39" cy="18.5" r="1.9" style={f(c.ink)} />
        <circle cx="44" cy="18.5" r="1.9" style={f(c.ink)} />
        <circle cx="49" cy="18.5" r="1.9" style={f(c.ink)} />
      </g>
    </>
  );
}

function BoldB({ c, letter }: { c: MarkColors; letter: string }) {
  return (
    <>
      <circle cx="26" cy="22.5" r="4.6" style={f(letter)} />
      <circle cx="48" cy="22.5" r="4.6" style={f(letter)} />
      <rect x="12" y="6" width="14" height="50" rx="7" style={f(letter)} />
      <circle cx="37" cy="38" r="19" style={f(letter)} />
      <circle cx="37" cy="38" r="10.5" style={f(c.accent)} />
      <rect x="30.5" y="38.5" width="13" height="8.2" rx="4.1" style={f(c.snout)} />
      <ellipse cx="34.6" cy="41.8" rx="1.3" ry="1.7" style={f(c.ink)} />
      <ellipse cx="39.4" cy="41.8" rx="1.3" ry="1.7" style={f(c.ink)} />
      <circle cx="32.2" cy="34" r="1.6" style={f(c.ink)} />
      <circle cx="41.8" cy="34" r="1.6" style={f(c.ink)} />
    </>
  );
}

function BoldMark({ c, tile = true }: { c: MarkColors; tile?: boolean }) {
  return (
    <>
      {tile ? <rect width="64" height="64" rx="16" style={f(c.tile)} /> : null}
      <BoldB c={c} letter={tile ? c.body : c.primary} />
    </>
  );
}

const markBySlug: Record<string, (props: { c: MarkColors }) => React.JSX.Element> = {
  warm: WarmMark,
  still: StillMark,
  perch: PerchMark,
  bold: BoldMark,
};

export function BrandMark({ slug, colors = cssVarColors, className }: { slug: string; colors?: MarkColors; className?: string }) {
  const Mark = markBySlug[slug];
  if (!Mark) return null;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <Mark c={colors} />
    </svg>
  );
}

export function BrandLogo({ slug, wordmarkClass }: { slug: string; wordmarkClass: string }) {
  if (slug === 'bold') {
    return (
      <span className="flex items-center gap-0 text-2xl leading-none text-foreground">
        <span className={wordmarkClass}>rota</span>
        <svg viewBox="11 4 46 54" className="mx-[1px] h-9 w-[30px]" aria-hidden="true">
          <BoldMark c={cssVarColors} tile={false} />
        </svg>
        <span className={wordmarkClass}>ara</span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-2 text-foreground">
      <BrandMark slug={slug} className="size-8" />
      <span className={`text-xl ${wordmarkClass}`}>Rotabara</span>
    </span>
  );
}
