import {
  apiErrorCode,
  byDaysThenTimes,
  type AddedUnavailableEveryWeek,
  type UnavailableEveryWeek,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { findClashingShifts } from '#src/features/unavailable-dates/clashing-shift-data.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import {
  createUnavailableEveryWeek,
  deleteUnavailableEveryWeek,
  findUnavailableEveryWeekOfVenue,
  type UnavailableEveryWeekKey,
} from './unavailable-every-week-data.js';

export function createUnavailableEveryWeekService({ db, clock }: { db: Db; clock: Clock }) {
  return {
    async list(venueId: string): Promise<UnavailableEveryWeek[]> {
      const entries = await findUnavailableEveryWeekOfVenue(db, venueId);
      return entries.sort(byDaysThenTimes);
    },

    async add(
      staffMemberKey: StaffMemberKey,
      request: UnavailableEveryWeekRequest,
      timeZone: string,
    ): Promise<{ ok: true; unavailableEveryWeek: AddedUnavailableEveryWeek } | Refused<'not_found'>> {
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, staffMemberKey))) return refuse(apiErrorCode.not_found);
        const unavailableEveryWeek = await createUnavailableEveryWeek(tx, staffMemberKey.id, request);
        const clashingShifts = await findClashingShifts(
          tx,
          { staffMemberId: staffMemberKey.id, timeZone, notEndedBy: clock.now() },
          { dates: [], everyWeek: [unavailableEveryWeek] },
        );
        return { ok: true as const, unavailableEveryWeek: { ...unavailableEveryWeek, clashingShifts } };
      });
    },

    async remove(key: UnavailableEveryWeekKey): Promise<{ ok: true } | Refused<'not_found'>> {
      if (!(await deleteUnavailableEveryWeek(db, key))) return refuse(apiErrorCode.not_found);
      return { ok: true };
    },
  };
}

export type UnavailableEveryWeekService = ReturnType<typeof createUnavailableEveryWeekService>;
