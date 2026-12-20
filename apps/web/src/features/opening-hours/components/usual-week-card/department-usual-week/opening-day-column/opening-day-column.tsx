import { type Weekday } from '@rota-ready/shared';
import { Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { EditOpeningHoursDialog } from './edit-opening-hours-dialog/edit-opening-hours-dialog';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { useOpeningDay } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DayShiftNeeds } from '@/features/shift-needs/components/day-shift-needs/day-shift-needs';

interface OpeningDayColumnProps {
  department: DepartmentRef;
  weekday: Weekday;
  hasShiftNeeds: boolean;
}

export function OpeningDayColumn({ department, weekday, hasShiftNeeds }: OpeningDayColumnProps) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const isClosed = periods.length === 0;

  return (
    <li
      aria-label={t(`openingHours.weekday.${weekday}`)}
      className={cn('flex min-w-0 flex-col gap-2 rounded-lg border p-2', isClosed && 'day-closed border-closed-border')}
    >
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold break-words">{t(`openingHours.weekday.${weekday}`)}</h3>
        <EditOpeningHoursDialog department={department} weekday={weekday} hasShiftNeeds={hasShiftNeeds} />
      </div>
      {isClosed ? (
        <p className="flex items-center gap-1 text-sm">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          {t('openingHours.closedEveryWeek')}
        </p>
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
