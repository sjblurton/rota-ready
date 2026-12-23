import type { OpeningHours, Weekday } from '@rota-ready/shared';

export function closedWeekdays(openingHours: OpeningHours): Weekday[] {
  return openingHours.days.filter((day) => day.periods.length === 0).map((day) => day.weekday);
}
