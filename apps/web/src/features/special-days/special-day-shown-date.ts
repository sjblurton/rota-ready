import { formatLocalDate, formatYearlyDate, type SpecialDay } from '@rota-ready/shared';

export function shownDateOf(specialDay: SpecialDay): string {
  return specialDay.repeatsEveryYear
    ? formatYearlyDate(specialDay.date)
    : formatLocalDate(specialDay.date, { withYear: true });
}
