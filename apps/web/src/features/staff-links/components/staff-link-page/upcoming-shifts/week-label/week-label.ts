import { formatLocalDate, formatYear } from '@rota-ready/shared';

type WeekLabelArguments = { weekStart: string; firstWeekStart: string };

export function weekLabel({ weekStart, firstWeekStart }: WeekLabelArguments) {
  const date = formatLocalDate(weekStart);
  return formatYear(weekStart) === formatYear(firstWeekStart) ? date : `${date} ${formatYear(weekStart)}`;
}
