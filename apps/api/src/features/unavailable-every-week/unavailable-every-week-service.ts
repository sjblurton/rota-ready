import {
  apiErrorCode,
  byDaysThenTimes,
  type UnavailableEveryWeek,
  type UnavailableEveryWeekRequest,
} from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import {
  createUnavailableEveryWeek,
  deleteUnavailableEveryWeek,
  findUnavailableEveryWeekOfVenue,
  type UnavailableEveryWeekKey,
} from './unavailable-every-week-data.js';

export function createUnavailableEveryWeekService({ db }: { db: Db }) {
  return {
    async list(venueId: string): Promise<UnavailableEveryWeek[]> {
      const entries = await findUnavailableEveryWeekOfVenue(db, venueId);
      return entries.sort(byDaysThenTimes);
    },

    async add(
      staffMemberKey: StaffMemberKey,
      request: UnavailableEveryWeekRequest,
    ): Promise<{ ok: true; unavailableEveryWeek: UnavailableEveryWeek } | Refused<'not_found'>> {
      return db.$transaction(async (tx) => {
        if (!(await lockActiveStaffMemberUntilCommit(tx, staffMemberKey))) return refuse(apiErrorCode.not_found);
        return {
          ok: true as const,
          unavailableEveryWeek: await createUnavailableEveryWeek(tx, staffMemberKey.id, request),
        };
      });
    },

    async remove(key: UnavailableEveryWeekKey): Promise<{ ok: true } | Refused<'not_found'>> {
      if (!(await deleteUnavailableEveryWeek(db, key))) return refuse(apiErrorCode.not_found);
      return { ok: true };
    },
  };
}

export type UnavailableEveryWeekService = ReturnType<typeof createUnavailableEveryWeekService>;
