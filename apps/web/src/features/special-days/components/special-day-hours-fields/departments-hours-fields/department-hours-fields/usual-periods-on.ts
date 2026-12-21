import { isLocalDate, weekdayOf, type OpeningHours, type OpeningPeriod } from '@rota-ready/shared';

export function usualPeriodsOn(openingHours: OpeningHours, date: string): OpeningPeriod[] | null {
  if (!isLocalDate(date)) {
    return null;
  }
  return openingHours.days.find(({ weekday }) => weekday === weekdayOf(date))?.periods ?? [];
}
