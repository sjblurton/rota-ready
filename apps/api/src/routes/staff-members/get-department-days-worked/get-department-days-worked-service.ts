import { apiErrorCode, memberRole, type MemberRole, localDateOf, type DepartmentDaysWorked } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { compareDepartment } from '#src/modules/comparisons/compare-department.js';
import { canEditDepartment } from '#src/modules/department-access/can-edit-department.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import {
  countDepartmentsWithoutAccess,
  findActiveStaffMember,
  findPublishedWeeksListing,
  findStaffMemberEditableBy,
  findShiftsWorked,
} from './get-department-days-worked-data.js';
import {
  chooseDays,
  bigDaysOf,
  weekendsOf,
  rangeToLookUp,
  whatWeKnowOf,
} from '#src/routes/staff-members/get-department-days-worked/service-utils/department-days-worked.js';

interface GetDepartmentDaysWorkedServiceDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

type Asked = { role: MemberRole; userId: string };

type GetDepartmentDaysWorkedArguments = {
  department: RotaDepartment;
  staffMemberId: string;
  weekStart: string;
  asked: Asked;
};

type FindAskedForArguments = { key: StaffMemberKey; department: RotaDepartment; asked: Asked };

async function findAskedFor(db: Db, { key, department, asked }: FindAskedForArguments) {
  if (asked.role === memberRole.owner) {
    return findActiveStaffMember(db, key);
  }
  const mayAsk = await canEditDepartment(db, { userId: asked.userId, departmentId: department.id });
  return mayAsk ? findStaffMemberEditableBy(db, { key, userId: asked.userId }) : null;
}

async function seesEveryDepartment(db: Db, venueId: string, { role, userId }: Asked) {
  return role === memberRole.owner || (await countDepartmentsWithoutAccess(db, { venueId, userId })) === 0;
}

export function createGetDepartmentDaysWorkedService({
  db,
  clock,
  bankHolidays,
}: GetDepartmentDaysWorkedServiceDependencies) {
  return async function getDepartmentDaysWorked(
    venue: Venue,
    { department, staffMemberId, weekStart, asked }: GetDepartmentDaysWorkedArguments,
  ): Promise<Refused<'not_found'> | { ok: true; daysWorked: DepartmentDaysWorked }> {
    const key = { id: staffMemberId, venueId: venue.id };
    const staffMember = await findAskedFor(db, { key, department, asked });
    if (!staffMember) {
      return refuse(apiErrorCode.not_found);
    }
    const comparison = await compareDepartment(
      { db, clock },
      { venue, department, weekStart, onlyStaffMemberId: staffMemberId },
    );
    const weekends = weekendsOf(comparison);
    if (!(await seesEveryDepartment(db, venue.id, asked))) {
      return { ok: true, daysWorked: { weekends, bigDays: [] } };
    }
    const chosen = chooseDays({ weekStart, bankHolidays: await bankHolidays.allOf(venue) });
    const { weeks, startingBetween } = rangeToLookUp({ chosen, timeZone: venue.timeZone });
    const [publishedWeeksListing, shifts] = await Promise.all([
      findPublishedWeeksListing(db, { key, weeks }),
      findShiftsWorked(db, { key, startingBetween }),
    ]);
    const dayWorked = whatWeKnowOf({
      timeZone: venue.timeZone,
      today: localDateOf(clock.now(), venue.timeZone),
      shiftStarts: shifts.map(({ startsAt }) => startsAt),
      publishedWeeksListing,
    });
    return { ok: true, daysWorked: { weekends, bigDays: bigDaysOf({ chosen, dayWorked }) } };
  };
}

export type GetDepartmentDaysWorkedService = ReturnType<typeof createGetDepartmentDaysWorkedService>;
