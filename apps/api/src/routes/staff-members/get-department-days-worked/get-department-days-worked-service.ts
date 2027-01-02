import { apiErrorCode, memberRole, type DepartmentDaysWorked } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { StaffMemberKey } from '#src/modules/staff-members/staff-member-data.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { BankHolidayService } from '#src/modules/bank-holidays/bank-holiday-service.js';
import { compareDepartment } from '#src/modules/comparisons/compare-department.js';
import { canEditDepartment } from '#src/modules/department-access/can-edit-department.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { chooseDays } from '#src/modules/big-days/big-days.js';
import { findBigDaysOfStaff } from '#src/modules/big-days/find-big-days.js';
import { seesEveryDepartment, type Asked } from '#src/modules/department-access/sees-every-department.js';
import { findActiveStaffMember, findStaffMemberEditableBy } from './get-department-days-worked-data.js';
import { weekendsOf } from '#src/routes/staff-members/get-department-days-worked/service-utils/department-days-worked.js';

interface GetDepartmentDaysWorkedServiceDependencies {
  db: Db;
  clock: Clock;
  bankHolidays: BankHolidayService;
}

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
    const bigDaysOfThem = await findBigDaysOfStaff({ db, clock }, { venue, staffMemberIds: [staffMemberId], chosen });
    return { ok: true, daysWorked: { weekends, bigDays: bigDaysOfThem.get(staffMemberId) ?? [] } };
  };
}

export type GetDepartmentDaysWorkedService = ReturnType<typeof createGetDepartmentDaysWorkedService>;
