import type { StaffMemberWeekHours } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDurationText } from '@/features/rota/components/rota-page/duration-text/duration-text';

const MINUTES_PER_HOUR = 60;

export function StaffHours({ hours }: { hours: StaffMemberWeekHours | undefined }) {
  const { t } = useTranslation();
  const durationText = useDurationText();
  const duration = (minutes: number) =>
    minutes > 0 && minutes < MINUTES_PER_HOUR ? t('rota.hours.minutesOnly', { minutes }) : durationText(minutes);
  if (!hours) return null;
  const { workedMinutes, targetMinutes, maximumMinutes } = hours;
  const overBy = maximumMinutes !== null && workedMinutes > maximumMinutes ? workedMinutes - maximumMinutes : null;
  return (
    <p className="flex max-w-full flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{t('rota.hours.worked', { worked: duration(workedMinutes) })}</span>
      {targetMinutes !== null && <span>{t('rota.hours.target', { target: duration(targetMinutes) })}</span>}
      {maximumMinutes !== null && <span>{t('rota.hours.maximum', { maximum: duration(maximumMinutes) })}</span>}
      {overBy !== null && (
        <span className="flex items-center gap-1 rounded-sm border border-warning-border bg-warning px-1 font-medium text-warning-foreground">
          <TriangleAlert aria-hidden="true" className="size-3 shrink-0" />
          {t('rota.hours.over', { over: duration(overBy) })}
        </span>
      )}
    </p>
  );
}
