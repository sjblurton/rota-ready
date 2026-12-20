import { byDaysThenTimes, type UnavailableEveryWeek } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { findUnavailableEveryWeekOfVenue } from './list-unavailable-every-week-data.js';

export function createListUnavailableEveryWeekService({ db }: { db: Db }) {
  return async function listUnavailableEveryWeek(venueId: string): Promise<UnavailableEveryWeek[]> {
    const entries = await findUnavailableEveryWeekOfVenue(db, venueId);
    return entries.toSorted(byDaysThenTimes);
  };
}

export type ListUnavailableEveryWeekService = ReturnType<typeof createListUnavailableEveryWeekService>;
