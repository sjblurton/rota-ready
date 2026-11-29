import { WEEKDAYS, type OpeningHours, type OpeningHoursRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { moveUntilCloseShiftsToClose } from '#src/features/rota/shift-service.js';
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

export function createOpeningHoursService({ db, clock }: { db: Db; clock: Clock }) {
  return {
    get(venueId: string): Promise<OpeningHours> {
      return openingHoursOf(db, venueId);
    },

    set(venueId: string, { weekdays, periods }: OpeningHoursRequest): Promise<OpeningHours> {
      return db.$transaction(async (tx) => {
        await lockVenueUntilCommit(tx, venueId);
        await replaceOpeningPeriods(tx, venueId, weekdays, periods);
        await moveUntilCloseShiftsToClose(tx, venueId, clock.now());
        return openingHoursOf(tx, venueId);
      });
    },
  };
}

export type OpeningHoursService = ReturnType<typeof createOpeningHoursService>;
