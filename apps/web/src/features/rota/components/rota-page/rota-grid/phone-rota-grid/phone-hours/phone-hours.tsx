import type { StaffMemberWeekHours } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TruncatedText } from '@/components/truncated-text/truncated-text';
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
  const line = hoursLine();
  function hoursLine() {
    if (limit === null) {
      return worked;
    }
    if (bothLimits) {
      return t('rota.phone.hoursOfTargetAndMaximum', {
        worked,
        target: duration(bothLimits.targetMinutes),
        maximum: duration(bothLimits.maximumMinutes),
      });
    }
    return t(overBy === null && targetMinutes === null ? 'rota.phone.hoursOfMaximum' : 'rota.phone.hoursOf', {
      worked,
      limit: duration(limit),
    });
  }
  return (
    <span
      className={
        overBy === null
          ? 'flex max-w-full min-w-0 items-center gap-1 text-sm text-muted-foreground'
          : 'flex max-w-full min-w-0 items-center gap-1 text-sm font-semibold text-destructive'
      }
    >
      {overBy !== null && <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />}
      <TruncatedText text={line} />
      {overBy !== null && <span className="sr-only">{t('rota.hours.over', { over: duration(overBy) })}</span>}
    </span>
  );
}
