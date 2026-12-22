import type { StaffMemberWeekHours } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useHoursDuration } from '../../hours-duration/hours-duration';

export function PhoneHours({ hours }: { hours: StaffMemberWeekHours | undefined }) {
  const { t } = useTranslation();
  const duration = useHoursDuration();
  if (!hours) {
    return null;
  }
  const { workedMinutes, targetMinutes, maximumMinutes } = hours;
  const overBy = maximumMinutes !== null && workedMinutes > maximumMinutes ? workedMinutes - maximumMinutes : null;
  const limit = overBy === null ? (targetMinutes ?? maximumMinutes) : maximumMinutes;
  const bothLimits =
    overBy === null && targetMinutes !== null && maximumMinutes !== null ? { targetMinutes, maximumMinutes } : null;
  const worked = duration(workedMinutes);
  return (
    <span
      className={
        overBy === null
          ? 'ml-auto flex max-w-full items-center gap-1 text-sm text-muted-foreground'
          : 'ml-auto flex max-w-full items-center gap-1 text-sm font-semibold text-destructive'
      }
    >
      {overBy !== null && <TriangleAlert aria-hidden="true" className="size-4" />}
      {limit === null && worked}
      {limit !== null &&
        bothLimits &&
        t('rota.phone.hoursOfTargetAndMaximum', {
          worked,
          target: duration(bothLimits.targetMinutes),
          maximum: duration(bothLimits.maximumMinutes),
        })}
      {limit !== null &&
        !bothLimits &&
        t(overBy === null && targetMinutes === null ? 'rota.phone.hoursOfMaximum' : 'rota.phone.hoursOf', {
          worked,
          limit: duration(limit),
        })}
      {overBy !== null && <span className="sr-only">{t('rota.hours.over', { over: duration(overBy) })}</span>}
    </span>
  );
}
