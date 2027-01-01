import { formatDayOfMonth, formatLocalDate, formatShortWeekday, formatTime } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import type { ShiftDay } from '@/features/rota/components/rota-page/rota-grid/add-shift-form-dialog/add-shift-form/shift-day-plan/shift-day-plan';
import { useUnavailableDayLabel } from '@/features/rota/components/rota-page/rota-grid/unavailable-day-label/unavailable-day-label';
import { shiftDayTagOf } from './shift-day-tag-of';

const looks = {
  free: 'aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary aria-pressed:hover:text-primary-foreground',
  refused:
    'border-dashed bg-muted text-muted-foreground aria-pressed:border-warning-border aria-pressed:bg-warning aria-pressed:text-warning-foreground aria-pressed:hover:bg-warning aria-pressed:hover:text-warning-foreground',
};

type ShiftDayButtonProps = { day: ShiftDay; timeZone: string; onToggle: (date: string) => void };

export function ShiftDayButton({ day, timeZone, onToggle }: ShiftDayButtonProps) {
  const { t } = useTranslation();
  const unavailableLabel = useUnavailableDayLabel();
  const tag = shiftDayTagOf(day);
  const notes = [
    ...day.worked.map(({ startsAt, endsAt }) =>
      t('rota.addDays.alreadyHas', {
        start: formatTime(startsAt, { timeZone }),
        end: formatTime(endsAt, { timeZone }),
      }),
    ),
    ...(day.unavailable ? [unavailableLabel(day.unavailable)] : []),
    ...(day.closedDay ? [t('rota.addDays.closed')] : []),
  ];

  return (
    <Button
      type="button"
      variant="outline"
      className={`h-auto min-h-16 min-w-0 flex-col justify-start gap-0 px-0.5 py-1 text-xs leading-tight font-normal ${day.refusal ? looks.refused : looks.free}`}
      aria-pressed={day.isPicked}
      aria-label={[formatLocalDate(day.date), notes.join(' · ')].filter(Boolean).join(', ')}
      onClick={() => onToggle(day.date)}
    >
      <span>{formatShortWeekday(day.date)}</span>
      <span className="text-base font-bold">{formatDayOfMonth(day.date)}</span>
      <span className="min-h-[2lh] whitespace-normal">{tag && t(`rota.addDays.tag.${tag}`)}</span>
    </Button>
  );
}
