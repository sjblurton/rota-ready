import { apiErrorCode, wholeDaysOf, type AddedUnavailableDate, type UnavailableDateRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockActiveStaffMemberUntilCommit, type StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { findClashingShifts } from '#src/modules/unavailable-dates/clashing-shift-data.js';
import { createUnavailableDate } from './add-unavailable-date-data.js';

type CreateAddUnavailableDateServiceArguments = { db: Db; clock: Clock };

export function createAddUnavailableDateService({ db, clock }: CreateAddUnavailableDateServiceArguments) {
  return async function addUnavailableDate(
    staffMemberKey: StaffMemberKey,
    request: UnavailableDateRequest,
    timeZone: string,
  ): Promise<Refused<'not_found'> | { ok: true; unavailableDate: AddedUnavailableDate }> {
    return db.$transaction(async (tx) => {
      if (!(await lockActiveStaffMemberUntilCommit(tx, staffMemberKey))) {
        return refuse(apiErrorCode.not_found);
      }
      const unavailableDate = await createUnavailableDate(tx, staffMemberKey.id, request);
      const unavailableTime = wholeDaysOf({ firstDate: request.firstDate, lastDate: request.lastDate, timeZone });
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
  };
}

export type AddUnavailableDateService = ReturnType<typeof createAddUnavailableDateService>;
