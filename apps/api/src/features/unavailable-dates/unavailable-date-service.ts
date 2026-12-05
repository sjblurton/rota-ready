import {
  apiErrorCode,
  byFirstDate,
  localDateOf,
  type UnavailableDate,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import {
  createUnavailableDate,
  deleteUnavailableDate,
  findUnavailableDatesEndingFrom,
  type UnavailableDateKey,
} from './unavailable-date-data.js';

type UnavailableDateVenue = Pick<Venue, 'id' | 'timeZone'>;

export function createUnavailableDateService({ db, clock }: { db: Db; clock: Clock }) {
  function todayAt(venue: UnavailableDateVenue): string {
    return localDateOf(clock.now(), venue.timeZone);
  }

  return {
    async list(venue: UnavailableDateVenue): Promise<UnavailableDate[]> {
      const unavailableDates = await findUnavailableDatesEndingFrom(db, venue.id, todayAt(venue));
      return unavailableDates.sort(byFirstDate);
    },

    async add(
      venue: UnavailableDateVenue,
      staffMemberKey: StaffMemberKey,
      request: UnavailableDateRequest,
    ): Promise<{ ok: true; unavailableDate: UnavailableDate } | Refused<'not_found' | 'unavailable_date_past'>> {
      if (request.lastDate < todayAt(venue)) return refuse(apiErrorCode.unavailable_date_past);
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, staffMemberKey))) return refuse(apiErrorCode.not_found);
        return { ok: true as const, unavailableDate: await createUnavailableDate(tx, staffMemberKey.id, request) };
      });
    },

    async remove(key: UnavailableDateKey): Promise<{ ok: true } | Refused<'not_found'>> {
      if (!(await deleteUnavailableDate(db, key))) return refuse(apiErrorCode.not_found);
      return { ok: true };
    },
  };
}

export type UnavailableDateService = ReturnType<typeof createUnavailableDateService>;
