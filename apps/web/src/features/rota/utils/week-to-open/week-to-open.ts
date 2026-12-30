import { weekStartOf } from '@rota-ready/shared';
import { lastViewedWeek } from '@/features/rota/utils/last-viewed-week/last-viewed-week';

type WeekToOpenArguments = { now: Date; timeZone: string };

export function weekToOpen(venueId: string, { now, timeZone }: WeekToOpenArguments) {
  const viewed = lastViewedWeek(venueId, { now, timeZone });
  return { weekStart: viewed?.weekStart ?? weekStartOf(now, timeZone), departmentId: viewed?.departmentId };
}
