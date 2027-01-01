import { weekendDayState, type WeekendDayState } from '@rota-ready/shared';

const squares: Record<WeekendDayState, string> = {
  worked: 'border border-primary bg-primary',
  planned: 'border-2 border-dashed border-primary bg-primary/50',
  off: 'border border-muted-foreground bg-background',
  unavailable: 'border border-muted-foreground bg-background text-muted-foreground',
  not_on_rota: '',
};

export function WeekendSquare({ state }: { state: WeekendDayState }) {
  return (
    <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-sm ${squares[state]}`}>
      {state === weekendDayState.unavailable && (
        <svg viewBox="0 0 24 24" className="size-full" fill="none" stroke="currentColor" strokeWidth="3">
          <path d="M0 8 8 0M0 16 16 0M0 24 24 0M8 24 24 8M16 24 24 16" />
        </svg>
      )}
      {state === weekendDayState.not_on_rota && <span className="size-1.5 rounded-full bg-muted-foreground" />}
    </span>
  );
}
