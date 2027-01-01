import { formatTime, unmetShiftNeeds, weekDays, type ShiftNeedShortfall } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { reply } from '#src/contracts/endpoint.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import { findShiftNeedsWithRole, findShiftsOfDepartmentWeek } from './get-shortfalls-data.js';

export function createGetShortfallsService({ db }: { db: Db }) {
  return async function getShortfalls(venue: Venue, department: RotaDepartment, weekStart: string) {
    const [shiftNeeds, shifts, departmentClose] = await Promise.all([
      findShiftNeedsWithRole(db, department),
      findShiftsOfDepartmentWeek(db, { departmentId: department.id, weekStart }),
      closesOf(db, venue, department.id),
    ]);
    const roleOf = new Map(shiftNeeds.map(({ id, role }) => [id, role]));
    const unmet = unmetShiftNeeds({
      dates: weekDays(weekStart),
      shiftNeeds,
      departmentClose,
      shifts: shifts.map(({ startsAt, endsAt, ...shift }) => ({
        ...shift,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
      })),
    });
    const shortfalls: ShiftNeedShortfall[] = unmet.map(({ shiftNeed, date, startsAt, short }) => ({
      shiftNeedId: shiftNeed.id,
      date,
      role: roleOf.get(shiftNeed.id) ?? '',
      startTime: formatTime(startsAt, { timeZone: venue.timeZone }),
      endTime: shiftNeed.endTime,
      short,
    }));
    return reply(shortfalls);
  };
}

export type GetShortfallsService = ReturnType<typeof createGetShortfallsService>;
