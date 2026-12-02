import { apiErrorCode, localDateOf, type SpecialDay, type SpecialDayRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { changeHoursAndMoveUntilCloseShifts } from '#src/features/rota/shift-service.js';
import {
  createSpecialDay,
  deleteSpecialDay,
  findSpecialDay,
  findSpecialDaysFrom,
  isSpecialDayDateTaken,
  replaceSpecialDay,
} from './special-day-data.js';

interface SpecialDayVenue {
  id: string;
  timeZone: string;
}

export interface SpecialDayKey {
  id: string;
  venue: SpecialDayVenue;
}

type SavedSpecialDay = { ok: true; specialDay: SpecialDay };

export function createSpecialDayService({ db, clock }: { db: Db; clock: Clock }) {
  function todayAt(venue: SpecialDayVenue): string {
    return localDateOf(clock.now(), venue.timeZone);
  }

  function hasPassed(date: string, venue: SpecialDayVenue): boolean {
    return date < todayAt(venue);
  }

  function changeHoursOf<Changed>(
    venue: SpecialDayVenue,
    change: (tx: Prisma.TransactionClient) => Promise<Changed>,
  ): Promise<Changed> {
    return changeHoursAndMoveUntilCloseShifts(db, venue.id, clock.now(), change);
  }

  async function findUpcoming(tx: Prisma.TransactionClient, { id, venue }: SpecialDayKey) {
    const specialDay = await findSpecialDay(tx, venue.id, id);
    if (!specialDay) return refuse(apiErrorCode.not_found);
    if (hasPassed(specialDay.date, venue)) return refuse(apiErrorCode.special_day_past);
    return { ok: true as const, specialDay };
  }

  return {
    list(venue: SpecialDayVenue): Promise<SpecialDay[]> {
      return findSpecialDaysFrom(db, venue.id, todayAt(venue));
    },

    add(
      venue: SpecialDayVenue,
      request: SpecialDayRequest,
    ): Promise<SavedSpecialDay | Refused<'special_day_taken' | 'special_day_past'>> {
      if (hasPassed(request.date, venue)) return Promise.resolve(refuse(apiErrorCode.special_day_past));
      return changeHoursOf(venue, async (tx) => {
        if (await isSpecialDayDateTaken(tx, venue.id, request.date)) return refuse(apiErrorCode.special_day_taken);
        return { ok: true as const, specialDay: await createSpecialDay(tx, venue.id, request) };
      });
    },

    edit(
      key: SpecialDayKey,
      request: SpecialDayRequest,
    ): Promise<SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past'>> {
      return changeHoursOf(key.venue, async (tx) => {
        const upcoming = await findUpcoming(tx, key);
        if (!upcoming.ok) return upcoming;
        if (hasPassed(request.date, key.venue)) return refuse(apiErrorCode.special_day_past);
        if (await isSpecialDayDateTaken(tx, key.venue.id, request.date, key.id)) {
          return refuse(apiErrorCode.special_day_taken);
        }
        return { ok: true as const, specialDay: await replaceSpecialDay(tx, key.id, request) };
      });
    },

    remove(key: SpecialDayKey): Promise<{ ok: true } | Refused<'not_found' | 'special_day_past'>> {
      return changeHoursOf(key.venue, async (tx) => {
        const upcoming = await findUpcoming(tx, key);
        if (!upcoming.ok) return upcoming;
        await deleteSpecialDay(tx, key.id);
        return { ok: true as const };
      });
    },
  };
}

export type SpecialDayService = ReturnType<typeof createSpecialDayService>;
