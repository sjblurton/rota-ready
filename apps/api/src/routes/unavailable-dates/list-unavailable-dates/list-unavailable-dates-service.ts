import { byFirstDate, type UnavailableDate } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { findUnavailableDatesOfVenue } from './list-unavailable-dates-data.js';

export function createListUnavailableDatesService({ db }: { db: Db }) {
  return async function listUnavailableDates(venueId: string): Promise<UnavailableDate[]> {
    const unavailableDates = await findUnavailableDatesOfVenue(db, venueId);
    return unavailableDates.toSorted(byFirstDate);
  };
}

export type ListUnavailableDatesService = ReturnType<typeof createListUnavailableDatesService>;
