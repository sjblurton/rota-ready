import { apiErrorCode, type AddedUnavailableEveryWeek, type UnavailableEveryWeekRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { findClashingShifts } from '#src/modules/unavailable-dates/clashing-shift-data.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { createUnavailableEveryWeek } from './add-unavailable-every-week-data.js';

type CreateAddUnavailableEveryWeekServiceArguments = { db: Db; clock: Clock };

export function createAddUnavailableEveryWeekService({ db, clock }: CreateAddUnavailableEveryWeekServiceArguments) {
  return async function addUnavailableEveryWeek(
    staffMemberKey: StaffMemberKey,
    request: UnavailableEveryWeekRequest,
    timeZone: string,
  ): Promise<Refused<'not_found'> | { ok: true; unavailableEveryWeek: AddedUnavailableEveryWeek }> {
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, staffMemberKey))) {
        return refuse(apiErrorCode.not_found);
      }
      const unavailableEveryWeek = await createUnavailableEveryWeek(tx, staffMemberKey.id, request);
      const clashingShifts = await findClashingShifts(
        tx,
        { staffMemberId: staffMemberKey.id, timeZone, notEndedBy: clock.now() },
        { dates: [], everyWeek: [unavailableEveryWeek] },
      );
      return { ok: true as const, unavailableEveryWeek: { ...unavailableEveryWeek, clashingShifts } };
    });
  };
}

export type AddUnavailableEveryWeekService = ReturnType<typeof createAddUnavailableEveryWeekService>;
