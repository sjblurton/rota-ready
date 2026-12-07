import {
  apiErrorCode,
  byFirstDate,
  wholeDaysOf,
  type AddedUnavailableDate,
  type UnavailableDate,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import {
  createUnavailableDate,
  deleteUnavailableDate,
  findUnavailableDatesOfVenue,
  type UnavailableDateKey,
} from './unavailable-date-data.js';
import { findClashingShifts } from './clashing-shift-data.js';

export function createUnavailableDateService({ db, clock }: { db: Db; clock: Clock }) {
  return {
    async list(venueId: string): Promise<UnavailableDate[]> {
      const unavailableDates = await findUnavailableDatesOfVenue(db, venueId);
      return unavailableDates.sort(byFirstDate);
    },

    async add(
      staffMemberKey: StaffMemberKey,
      request: UnavailableDateRequest,
      timeZone: string,
    ): Promise<{ ok: true; unavailableDate: AddedUnavailableDate } | Refused<'not_found'>> {
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, staffMemberKey))) return refuse(apiErrorCode.not_found);
        const unavailableDate = await createUnavailableDate(tx, staffMemberKey.id, request);
        const unavailableTime = wholeDaysOf(request.firstDate, request.lastDate, timeZone);
        const now = clock.now();
        const clashingShifts = await findClashingShifts(
          tx,
          {
            staffMemberId: staffMemberKey.id,
            timeZone,
            notEndedBy: unavailableTime.startsAt > now ? unavailableTime.startsAt : now,
            startingBefore: unavailableTime.endsAt,
          },
          { dates: [unavailableDate], everyWeek: [] },
        );
        return { ok: true as const, unavailableDate: { ...unavailableDate, clashingShifts } };
      });
    },

    async remove(key: UnavailableDateKey): Promise<{ ok: true } | Refused<'not_found'>> {
      if (!(await deleteUnavailableDate(db, key))) return refuse(apiErrorCode.not_found);
      return { ok: true };
    },
  };
}

export type UnavailableDateService = ReturnType<typeof createUnavailableDateService>;
