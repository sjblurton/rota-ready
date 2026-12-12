import { type Weekday } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { EditOpeningHoursDialog } from './edit-opening-hours-dialog/edit-opening-hours-dialog';
import { openingHoursBarSegments } from './opening-hours-bar/opening-hours-bar';
import {
  useOpeningDay,
  type DepartmentRef,
} from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DayShiftNeeds } from '@/features/shift-needs/components/day-shift-needs/day-shift-needs';

interface OpeningDayColumnProps {
  department: DepartmentRef;
  weekday: Weekday;
  hasShiftNeeds: boolean;
}

export function OpeningDayColumn({ department, weekday, hasShiftNeeds }: OpeningDayColumnProps) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const closed = periods.length === 0;

  return (
    <li
      aria-label={t(`openingHours.weekday.${weekday}`)}
      className={cn('flex min-w-0 flex-col gap-2 rounded-lg border p-2', closed && 'bg-muted/50 text-muted-foreground')}
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold break-words">{t(`openingHours.weekday.${weekday}`)}</h3>
        <EditOpeningHoursDialog department={department} weekday={weekday} hasShiftNeeds={hasShiftNeeds} />
      </div>
      <div aria-hidden className="relative h-3 overflow-hidden rounded-sm bg-muted">
        {openingHoursBarSegments(periods).map(({ leftPercent, widthPercent }) => (
          <div
            key={leftPercent}
            className="absolute inset-y-0 rounded-sm bg-primary"
            style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
          />
        ))}
      </div>
      {closed ? (
        <p className="text-sm">{t('openingHours.closedEveryWeek')}</p>
      ) : (
        <ul className="flex flex-col text-sm">
          {periods.map(({ opensAt, closesAt }) => (
            <li key={opensAt}>{t('openingHours.period', { opensAt, closesAt })}</li>
          ))}
        </ul>
      )}
      {hasShiftNeeds && <DayShiftNeeds department={department} weekday={weekday} />}
    </li>
  );
}
