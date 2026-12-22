import { apiErrorCode, addDays, wholeDaysOf, type BusyTimes } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { findActiveStaffMember, findLiveShiftsOfStaffMemberBetween } from './get-busy-times-data.js';

type CreateGetBusyTimesServiceArguments = { db: Db };

type GetBusyTimesArguments = { staffMemberKey: StaffMemberKey; date: string; timeZone: string };

export function createGetBusyTimesService({ db }: CreateGetBusyTimesServiceArguments) {
  return async function getBusyTimes({
    staffMemberKey,
    date,
    timeZone,
  }: GetBusyTimesArguments): Promise<Refused<'not_found'> | { ok: true; busyTimes: BusyTimes }> {
    if (!(await findActiveStaffMember(db, staffMemberKey))) {
      return refuse(apiErrorCode.not_found);
    }
    const { startsAt, endsAt } = wholeDaysOf({ firstDate: date, lastDate: addDays(date, 1), timeZone });
    const shifts = await findLiveShiftsOfStaffMemberBetween(db, {
      staffMemberId: staffMemberKey.id,
      from: startsAt,
      to: endsAt,
    });
    return {
      ok: true,
      busyTimes: {
        shifts: shifts.map((shift) => ({
          id: shift.id,
          startsAt: shift.startsAt.toISOString(),
          endsAt: shift.endsAt.toISOString(),
        })),
      },
    };
  };
}

export type GetBusyTimesService = ReturnType<typeof createGetBusyTimesService>;
