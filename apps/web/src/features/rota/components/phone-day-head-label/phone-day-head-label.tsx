import { formatDayOfMonth, formatLocalDate, formatShortWeekday } from '@rota-ready/shared';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { DayHeadMarks } from './day-head-marks/day-head-marks';

export function PhoneDayHeadLabel({ day }: { day: RotaDay }) {
  return (
    <>
      <span className="sr-only">{formatLocalDate(day.date)}</span>
      <span aria-hidden="true" className="flex flex-col items-center leading-tight">
        <span className="text-muted-foreground">{formatShortWeekday(day.date)}</span>
        <span className="text-base font-semibold">{formatDayOfMonth(day.date)}</span>
      </span>
      <DayHeadMarks day={day} />
    </>
  );
}
