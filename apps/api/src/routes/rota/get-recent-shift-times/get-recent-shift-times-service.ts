import type { RecentShiftTimes } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { findNewestShifts } from './get-recent-shift-times-data.js';
import { recentShiftTimesOf } from '#src/routes/rota/get-recent-shift-times/service-utils/recent-shift-times-of.js';

const OWN_SHIFTS_LOOKED_AT = 20;
const DEPARTMENT_SHIFTS_LOOKED_AT = 200;

type CreateGetRecentShiftTimesServiceArguments = { db: Db };

type GetRecentShiftTimesArguments = { departmentId: string; staffMemberId: string; timeZone: string };

export function createGetRecentShiftTimesService({ db }: CreateGetRecentShiftTimesServiceArguments) {
  return async function getRecentShiftTimes({
    departmentId,
    staffMemberId,
    timeZone,
  }: GetRecentShiftTimesArguments): Promise<RecentShiftTimes> {
    const theirs = await findNewestShifts(db, { departmentId, staffMemberId, take: OWN_SHIFTS_LOOKED_AT });
    if (theirs.length > 0) {
      return recentShiftTimesOf({ newestFirst: theirs, own: true, timeZone });
    }
    const departments = await findNewestShifts(db, { departmentId, take: DEPARTMENT_SHIFTS_LOOKED_AT });
    return recentShiftTimesOf({ newestFirst: departments, own: false, timeZone });
  };
}

export type GetRecentShiftTimesService = ReturnType<typeof createGetRecentShiftTimesService>;
