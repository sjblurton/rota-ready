import { weekStartOf } from '@rota-ready/shared';

export interface ShiftsInWeek<Shift> {
  weekStart: string;
  shifts: Shift[];
}

export function groupShiftsByWeek<Shift extends { startsAt: string }>(
  shifts: Shift[],
  timeZone: string,
): ShiftsInWeek<Shift>[] {
  const inDateOrder = [...shifts].toSorted((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const weeks: ShiftsInWeek<Shift>[] = [];
  for (const shift of inDateOrder) {
    const weekStart = weekStartOf(new Date(shift.startsAt), timeZone);
    const week = weeks.at(-1);
    if (week?.weekStart === weekStart) {
      week.shifts.push(shift);
    } else {
      weeks.push({ weekStart, shifts: [shift] });
    }
  }
  return weeks;
}
