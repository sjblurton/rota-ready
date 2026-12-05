import { apiErrorCode, byFirstDate, type UnavailableDate, type UnavailableDateRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import {
  createUnavailableDate,
  deleteUnavailableDate,
  findUnavailableDatesOfVenue,
  type UnavailableDateKey,
} from './unavailable-date-data.js';

export function createUnavailableDateService({ db }: { db: Db }) {
  return {
    async list(venueId: string): Promise<UnavailableDate[]> {
      const unavailableDates = await findUnavailableDatesOfVenue(db, venueId);
      return unavailableDates.sort(byFirstDate);
    },

    async add(
      staffMemberKey: StaffMemberKey,
      request: UnavailableDateRequest,
    ): Promise<{ ok: true; unavailableDate: UnavailableDate } | Refused<'not_found'>> {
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
