import { addDays, apiErrorCode, localDateOf, memberRole, type Comparison, type MemberRole } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findActiveDepartments } from '#src/modules/departments/department-data.js';
import { startingStaffOf, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { isCoverStillAsked } from '#src/modules/shifts/cover-request.js';
import { closesOf } from '#src/modules/until-close/until-close.js';
import {
  canEditDepartment,
  findComparedStaff,
  findFirstWeekOnRecord,
  findFirstWeeksOnRota,
  findRotasOfDepartment,
  findRowsOfStaffInWeeks,
  findShiftsOfStaffInWeeks,
} from './get-comparison-data.js';
import { comparisonOf, weeksCompared } from '#src/routes/rota/get-comparison/service-utils/comparison-of.js';

interface GetComparisonServiceDependencies {
  db: Db;
  clock: Clock;
}

type GetComparisonArguments = {
  department: RotaDepartment;
  weekStart: string;
  asked: { role: MemberRole; userId: string };
};

export function createGetComparisonService({ db, clock }: GetComparisonServiceDependencies) {
  return async function getComparison(
    venue: Venue,
    { department, weekStart, asked }: GetComparisonArguments,
  ): Promise<Refused<'not_found'> | { ok: true; comparison: Comparison }> {
    const mayCompare =
      asked.role === memberRole.owner ||
      (await canEditDepartment(db, { userId: asked.userId, departmentId: department.id }));
    if (!mayCompare) {
      return refuse(apiErrorCode.not_found);
    }
    const weekStarts = weeksCompared({ weekStart, firstOnRecord: await findFirstWeekOnRecord(db, department.id) });
    const weeks = { from: weekStarts[0] ?? weekStart, to: weekStart };
    const rotas = await findRotasOfDepartment(db, { departmentId: department.id, weeks });
    const hasRotaOnScreen = rotas.some((rota) => rota.weekStart === weekStart);
    const startingStaff = hasRotaOnScreen ? [] : await startingStaffOf(db, department, weekStart);
    const listed = [...new Set([...rotas.flatMap((rota) => rota.staffMemberIds), ...startingStaff])];
    const staff = await findComparedStaff(db, {
      venueId: venue.id,
      ids: listed,
      dates: { from: weeks.from, to: addDays(weekStart, 6) },
    });
    const staffMemberIds = staff.map(({ id }) => id);
    const [shifts, rows, firstWeeksOnRota, departments] = await Promise.all([
      findShiftsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
      findRowsOfStaffInWeeks(db, { venueId: venue.id, staffMemberIds, weeks }),
      findFirstWeeksOnRota(db, { venueId: venue.id, staffMemberIds }),
      findActiveDepartments(db, venue.id),
    ]);
    const counted = shifts.filter((shift) => !isCoverStillAsked(shift, shift.rota.status));
    const departmentIds = [...new Set(counted.map((shift) => shift.departmentId))];
    const closes = await Promise.all(departmentIds.map(async (id) => [id, await closesOf(db, venue, id)] as const));
    return {
      ok: true,
      comparison: comparisonOf({
        departmentId: department.id,
        departments,
        weekStarts,
        rotas: hasRotaOnScreen ? rotas : [...rotas, { weekStart, status: null, staffMemberIds: startingStaff }],
        staff,
        shifts: counted,
        rows,
        closes: new Map(closes),
        firstWeeksOnRota,
        timeZone: venue.timeZone,
        today: localDateOf(clock.now(), venue.timeZone),
      }),
    };
  };
}

export type GetComparisonService = ReturnType<typeof createGetComparisonService>;
