import { apiErrorCode, localDateOf, type SpecialDay, type SpecialDayRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { isPrismaError, type Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  createSpecialDay,
  deleteSpecialDay,
  findSpecialDay,
  findSpecialDaysFrom,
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

function refuseGone(error: unknown): Refused<'not_found'> {
  if (isPrismaError(error, 'P2025')) return refuse(apiErrorCode.not_found);
  throw error;
}

function refuseTaken(error: unknown): Refused<'special_day_taken'> {
  if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.special_day_taken);
  throw error;
}

export function createSpecialDayService({ db, clock }: { db: Db; clock: Clock }) {
  function todayAt(venue: SpecialDayVenue): string {
    return localDateOf(clock.now(), venue.timeZone);
  }

  function hasPassed(date: string, venue: SpecialDayVenue): boolean {
    return date < todayAt(venue);
  }

  async function findUpcoming({ id, venue }: SpecialDayKey) {
    const specialDay = await findSpecialDay(db, venue.id, id);
    if (!specialDay) return refuse(apiErrorCode.not_found);
    if (hasPassed(specialDay.date, venue)) return refuse(apiErrorCode.special_day_past);
    return { ok: true as const, specialDay };
  }

  return {
    list(venue: SpecialDayVenue): Promise<SpecialDay[]> {
      return findSpecialDaysFrom(db, venue.id, todayAt(venue));
    },

    async add(
      venue: SpecialDayVenue,
      request: SpecialDayRequest,
    ): Promise<SavedSpecialDay | Refused<'special_day_taken' | 'special_day_past'>> {
      if (hasPassed(request.date, venue)) return refuse(apiErrorCode.special_day_past);
      try {
        return { ok: true, specialDay: await createSpecialDay(db, venue.id, request) };
      } catch (error) {
        return refuseTaken(error);
      }
    },

    async edit(
      key: SpecialDayKey,
      request: SpecialDayRequest,
    ): Promise<SavedSpecialDay | Refused<'not_found' | 'special_day_taken' | 'special_day_past'>> {
      const upcoming = await findUpcoming(key);
      if (!upcoming.ok) return upcoming;
      if (hasPassed(request.date, key.venue)) return refuse(apiErrorCode.special_day_past);
      try {
        return { ok: true, specialDay: await replaceSpecialDay(db, key.id, request) };
      } catch (error) {
        return isPrismaError(error, 'P2002') ? refuseTaken(error) : refuseGone(error);
      }
    },

    async remove(key: SpecialDayKey): Promise<{ ok: true } | Refused<'not_found' | 'special_day_past'>> {
      const upcoming = await findUpcoming(key);
      if (!upcoming.ok) return upcoming;
      try {
        await deleteSpecialDay(db, key.id);
        return { ok: true };
      } catch (error) {
        return refuseGone(error);
      }
    },
  };
}

export type SpecialDayService = ReturnType<typeof createSpecialDayService>;
