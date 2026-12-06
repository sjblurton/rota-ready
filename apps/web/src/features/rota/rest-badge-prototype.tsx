import { ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { otherShiftComes, restRule, type RestWarning } from '@rota-ready/shared';

export const REST_VARIANTS = {
  A: 'Badge beside the times (current)',
  B: 'Icon inside the Shift button',
  C: 'Amber Shift chip, no extra element',
  D: 'Corner flag on the cell',
  E: 'Amber edge on the side of the short rest',
} as const;
export type RestVariant = keyof typeof REST_VARIANTS;
const KEYS = Object.keys(REST_VARIANTS) as RestVariant[];

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}
function readVariant(): RestVariant {
  const value = new URLSearchParams(window.location.search).get('variant');
  return value && value in REST_VARIANTS ? (value as RestVariant) : 'A';
}
function setVariant(variant: RestVariant) {
  const url = new URL(window.location.href);
  url.searchParams.set('variant', variant);
  window.history.replaceState(window.history.state, '', url);
  listeners.forEach((listener) => listener());
}

export function useRestVariant() {
  return useSyncExternalStore(subscribe, readVariant, () => 'A' as RestVariant);
}

export function warnedSides(restWarnings: RestWarning[], shiftIds: string[]) {
  const daily = restWarnings.flatMap((warning) =>
    warning.rule === restRule.daily_rest && shiftIds.includes(warning.shiftId) ? [warning] : [],
  );
  return {
    any: daily.length > 0,
    left: daily.some((warning) => warning.otherShiftComes === otherShiftComes.before),
    right: daily.some((warning) => warning.otherShiftComes === otherShiftComes.after),
  };
}

export function cellPrototypeClass(variant: RestVariant, sides: ReturnType<typeof warnedSides>) {
  if (variant === 'D' && sides.any) return 'relative';
  if (variant === 'E') {
    if (sides.left && sides.right)
      return 'shadow-[inset_4px_0_0_0_var(--color-warning-border),inset_-4px_0_0_0_var(--color-warning-border)]';
    if (sides.left) return 'shadow-[inset_4px_0_0_0_var(--color-warning-border)]';
    if (sides.right) return 'shadow-[inset_-4px_0_0_0_var(--color-warning-border)]';
  }
  return '';
}

export function CornerFlag() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-0 right-0 size-0 border-t-[14px] border-l-[14px] border-t-warning-border border-l-transparent"
    />
  );
}

export function WeeklyMark({ variant }: { variant: RestVariant }) {
  if (variant === 'B') return <TriangleAlert aria-hidden="true" className="size-4 text-warning-foreground" />;
  return null;
}

export function weeklyNameClass(variant: RestVariant) {
  if (variant === 'C') return 'rounded-sm border border-warning-border bg-warning px-1 text-warning-foreground';
  if (variant === 'D' || variant === 'E') return 'border-b-2 border-dotted border-warning-border';
  return '';
}

export function RestVariantSwitcher() {
  const variant = useRestVariant();
  const step = (by: number) => setVariant(KEYS[(KEYS.indexOf(variant) + by + KEYS.length) % KEYS.length] ?? 'A');
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  if (!import.meta.env.DEV) return null;
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black px-3 py-2 text-sm text-white shadow-lg">
      <button type="button" aria-label="Previous variant" onClick={() => step(-1)}>
        <ChevronLeft className="size-4" />
      </button>
      <span>
        PROTOTYPE {variant}: {REST_VARIANTS[variant]}
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)}>
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
