import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse } from '#src/lib/service-result.js';
import { apiErrorCode } from '@rota-ready/shared';
import { createDepartmentService } from '#src/modules/departments/department-service.js';
import { departmentOfVenue, type ArchivedDepartment } from '#src/modules/departments/require-department.js';
import { findActiveRole } from '#src/modules/roles/role-data.js';
import { findShiftInWeek } from '#src/modules/shifts/shift-data.js';
import { findPublishedShiftShownTo } from '#src/modules/shift-notifications/shift-notification-data.js';
import { shiftNeedExists } from '#src/modules/shift-needs/shift-need-data.js';
import { specialDayExists } from '#src/modules/special-days/special-day-data.js';
import { activeStaffMemberExists } from '#src/modules/staff-members/staff-member-data.js';
import { departmentIfPlanHasShiftNeeds } from '#src/modules/shift-needs/shift-need-department.js';

interface DepartmentInput {
  venue: Venue;
  params: { departmentId: string };
}

interface ShiftInput {
  params: { weekStart: string; shiftId: string };
  department: { id: string };
}

interface RoleInput {
  venue: { id: string };
  params: { roleId: string };
}

interface StaffMemberInput {
  venue: { id: string };
  params: { staffMemberId: string };
}

interface SpecialDayInput {
  venue: { id: string };
  params: { specialDayId: string };
}

interface ShiftNeedInput {
  venue: { id: string };
  params: { shiftNeedId: string };
  department: { id: string };
}

interface StaffLinkShiftInput {
  staffMember: { id: string };
  params: { shiftId: string };
}

function foundIf(doesExist: boolean) {
  return doesExist ? found({ context: {} }) : refuse(apiErrorCode.not_found);
}

export function recordFinders({ db }: { db: Db }) {
  const departments = createDepartmentService({ db });

  function departmentIn(archived: ArchivedDepartment) {
    return async ({ venue, params }: DepartmentInput) => {
      const located = await departmentOfVenue(
        departments,
        { venueId: venue.id, departmentId: params.departmentId },
        { archived },
      );
      return located.ok ? found({ context: { department: located.department } }) : located;
    };
  }

  function shiftNeedsDepartmentIn(archived: ArchivedDepartment) {
    return async ({ venue, params }: DepartmentInput) => {
      const located = await departmentIfPlanHasShiftNeeds(
        departments,
        { venue, departmentId: params.departmentId },
        { archived },
      );
      return located.ok ? found({ context: { department: located.department } }) : located;
    };
  }

  return {
    activeDepartmentInPath: departmentIn('refused'),
    departmentInPathEvenIfArchived: departmentIn('readable'),
    activeShiftNeedsDepartmentInPath: shiftNeedsDepartmentIn('refused'),
    shiftNeedsDepartmentInPathEvenIfArchived: shiftNeedsDepartmentIn('readable'),
    shiftInPath: async ({ params, department }: ShiftInput) => {
      const shift = await findShiftInWeek(db, {
        id: params.shiftId,
        departmentId: department.id,
        weekStart: params.weekStart,
      });
      return foundIf(shift !== null);
    },
    activeRoleInPath: async ({ venue, params }: RoleInput) =>
      foundIf((await findActiveRole(db, { venueId: venue.id, id: params.roleId })) !== null),
    activeStaffMemberInPath: async ({ venue, params }: StaffMemberInput) =>
      foundIf(await activeStaffMemberExists(db, { id: params.staffMemberId, venueId: venue.id })),
    specialDayInPath: async ({ venue, params }: SpecialDayInput) =>
      foundIf(await specialDayExists(db, { id: params.specialDayId, venueId: venue.id })),
    shiftNeedInPath: async ({ venue, params, department }: ShiftNeedInput) =>
      foundIf(
        await shiftNeedExists(db, {
          id: params.shiftNeedId,
          department: { id: department.id, venueId: venue.id },
        }),
      ),
    publishedShiftOfStaffLinkInPath: async ({ staffMember, params }: StaffLinkShiftInput) =>
      foundIf(
        (await findPublishedShiftShownTo(db, { staffMemberId: staffMember.id, shiftId: params.shiftId })) !== null,
      ),
  };
}

export type RecordFinders = ReturnType<typeof recordFinders>;

export type RecordName = keyof RecordFinders;

type FinderResult<Name extends RecordName> = Awaited<ReturnType<RecordFinders[Name]>>;

type FoundContext<Result> = Result extends { ok: true; context: infer Context } ? Context : never;

type RefusedCode<Result> = Result extends { ok: false; code: infer Code } ? Code : never;

type UnionToIntersection<Union> = (Union extends unknown ? (value: Union) => void : never) extends (
  value: infer Intersection,
) => void
  ? Intersection
  : never;

export type RecordsContext<Names> = Names extends readonly RecordName[]
  ? UnionToIntersection<FoundContext<FinderResult<Names[number]>>>
  : unknown;

export type RecordsCode<Names> = Names extends readonly RecordName[] ? RefusedCode<FinderResult<Names[number]>> : never;

export type RecordsParams<Names> = Names extends readonly RecordName[]
  ? UnionToIntersection<Parameters<RecordFinders[Names[number]]>[0]['params']>
  : unknown;
