import { WEEKDAYS, type OpeningHours, type OpeningHoursRequest } from '@rota-ready/shared';
import type { Db, DbClient } from '#src/lib/db.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import { findOpeningPeriods, replaceOpeningPeriods } from './opening-hours-data.js';

async function openingHoursOf(db: DbClient, venueId: string): Promise<OpeningHours> {
  const periods = await findOpeningPeriods(db, venueId);
  return {
    days: WEEKDAYS.map((weekday) => ({
      weekday,
      periods: periods
        .filter((period) => period.weekday === weekday)
        .map(({ opensAt, closesAt }) => ({ opensAt, closesAt })),
    })),
  };
}

export function createOpeningHoursService({ db }: { db: Db }) {
  return {
    get(venueId: string): Promise<OpeningHours> {
      return openingHoursOf(db, venueId);
    },

    set(venueId: string, { weekdays, periods }: OpeningHoursRequest): Promise<OpeningHours> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        await replaceOpeningPeriods(tx, venueId, weekdays, periods);
        return openingHoursOf(tx, venueId);
      });
    },
  };
}

export type OpeningHoursService = ReturnType<typeof createOpeningHoursService>;
