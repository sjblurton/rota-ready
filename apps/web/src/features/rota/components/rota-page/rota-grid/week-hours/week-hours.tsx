import type { StaffMemberWeekHours } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useHoursDuration } from '../hours-duration/hours-duration';

export function WeekHours({ hours }: { hours: StaffMemberWeekHours | undefined }) {
  const { t } = useTranslation();
  const duration = useHoursDuration();
  if (!hours) {
    return null;
  }
  const { workedMinutes, targetMinutes, maximumMinutes } = hours;
  const overBy = maximumMinutes !== null && workedMinutes > maximumMinutes ? workedMinutes - maximumMinutes : null;
  const limit = overBy === null ? (targetMinutes ?? maximumMinutes) : maximumMinutes;
  const worked = duration(workedMinutes);
  const line =
    limit === null
      ? worked
      : t(targetMinutes === null && overBy === null ? 'rota.phone.hoursOfMaximum' : 'rota.phone.hoursOf', {
          worked,
          limit: duration(limit),
        });
  return (
    <span
      className={
        overBy === null
          ? 'inline-flex shrink-0 items-baseline gap-1 text-sm text-muted-foreground'
          : 'inline-flex shrink-0 items-baseline gap-1 text-sm font-semibold text-warning-foreground'
      }
    >
      {overBy !== null && <TriangleAlert aria-hidden="true" className="size-3.5 shrink-0 self-center" />}
      {line}
      {overBy !== null && <span className="sr-only">{t('rota.hours.overMaximum', { over: duration(overBy) })}</span>}
    </span>
  );
}
