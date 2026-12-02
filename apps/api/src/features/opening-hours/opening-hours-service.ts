import { WEEKDAYS, type OpeningHours, type OpeningHoursRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { changeHoursAndMoveUntilCloseShifts } from '#src/features/rota/shift-service.js';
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
      return changeHoursAndMoveUntilCloseShifts(db, venueId, clock.now(), async (tx) => {
        await replaceOpeningPeriods(tx, venueId, weekdays, periods);
        return openingHoursOf(tx, venueId);
      });
    },
  };
}

export type OpeningHoursService = ReturnType<typeof createOpeningHoursService>;
