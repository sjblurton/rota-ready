import type { StaffMemberWeekHours } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useHoursDuration } from '../../hours-duration/hours-duration';

export function PhoneHours({ hours }: { hours: StaffMemberWeekHours | undefined }) {
  const { t } = useTranslation();
  const duration = useHoursDuration();
  if (!hours) return null;
  const { workedMinutes, targetMinutes, maximumMinutes } = hours;
  const overBy = maximumMinutes !== null && workedMinutes > maximumMinutes ? workedMinutes - maximumMinutes : null;
  const limit = overBy === null ? (targetMinutes ?? maximumMinutes) : maximumMinutes;
  const worked = duration(workedMinutes);
  return (
    <p
      className={
        overBy === null
          ? 'flex shrink-0 items-center gap-1 text-sm text-muted-foreground'
          : 'flex shrink-0 items-center gap-1 text-sm font-semibold text-destructive'
      }
    >
      {overBy !== null && <TriangleAlert aria-hidden="true" className="size-4" />}
      {limit === null ? worked : t('rota.phone.hoursOf', { worked, limit: duration(limit) })}
      {overBy !== null && <span className="sr-only">{t('rota.hours.over', { over: duration(overBy) })}</span>}
    </p>
  );
}
