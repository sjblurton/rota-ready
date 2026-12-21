import type { StaffMemberWeekHours } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useHoursDuration } from '@/features/rota/components/rota-page/rota-grid/hours-duration/hours-duration';
import { maximumMarkOf } from '../../day-people/day-people';

export function DayHours({ hours }: { hours: StaffMemberWeekHours | undefined }) {
  const { t } = useTranslation();
  const duration = useHoursDuration();
  if (!hours) {
    return null;
  }
  const { workedMinutes, targetMinutes, maximumMinutes } = hours;
  const worked = duration(workedMinutes);
  const mark = maximumMarkOf(hours);
  let text = worked;
  if (targetMinutes !== null) {
    text = t('rota.phone.hoursOf', { worked, limit: duration(targetMinutes) });
  } else if (maximumMinutes !== null) {
    text = t('rota.phone.hoursOfMaximum', { worked, limit: duration(maximumMinutes) });
  }
  return (
    <>
      <span>{text}</span>
      {mark && (
        <span className="mt-1 flex w-fit items-center gap-1 rounded-sm border border-warning-border bg-warning px-1 text-xs font-medium text-warning-foreground">
          <TriangleAlert aria-hidden="true" className="size-3 shrink-0" />
          {mark.kind === 'at'
            ? t('rota.daySheet.atMaximum', { maximum: duration(maximumMinutes ?? 0) })
            : t('rota.daySheet.overMaximum', { over: duration(mark.overMinutes) })}
        </span>
      )}
    </>
  );
}
