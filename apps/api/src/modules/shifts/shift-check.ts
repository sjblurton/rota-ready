import { apiErrorCode, shiftTimesIssue, weekStartOf, type ShiftRequest, type RotaStatus } from '@rota-ready/shared';
import type { Prisma, Venue } from '#src/generated/prisma/client.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findUsualRole, lockActiveStaffMemberUntilCommit } from '#src/modules/staff-members/staff-member-data.js';
import { findActiveRole, findRole } from '#src/modules/roles/role-data.js';
import { shareVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import {
  findOverlappingShift,
  type NotifiedShiftTimes,
  type OverlappingShift,
  type ShiftTimes,
  type ShiftWithRole,
} from './shift-data.js';
import { closesOf, untilCloseEnd } from '#src/modules/until-close/until-close.js';
import { mayPutOnRota, type ManagerLimit } from './manager-limit.js';

type OverlapInOtherDepartment = Refused<'shift_overlaps_other_department'> & {
  otherDepartmentShift: NotifiedShiftTimes & { department: string };
};

export type SavedShiftResult =
  | Refused<'not_found' | 'invalid_request' | 'shift_overlaps' | 'shift_no_close'>
  | OverlapInOtherDepartment
  | { ok: true; shift: ShiftWithRole; rotaStatus: RotaStatus };

function refuseOverlap(overlapping: OverlappingShift, departmentId: string) {
  if (overlapping.departmentId === departmentId) {
    return refuse(apiErrorCode.shift_overlaps);
  }
  const { staffMemberId, startsAt, endsAt, untilClose, department } = overlapping;
  return {
    ...refuse(apiErrorCode.shift_overlaps_other_department),
    otherDepartmentShift: { staffMemberId, startsAt, endsAt, untilClose, department: department.name },
  };
}

type ResolveEndArguments = { venue: Venue; departmentId: string; startsAt: Date; request: ShiftRequest };

async function resolveEnd(
  tx: Prisma.TransactionClient,
  { venue, departmentId, startsAt, request }: ResolveEndArguments,
) {
  if (!request.untilClose) {
    return new Date(request.endsAt);
  }
  return untilCloseEnd(startsAt, await closesOf(tx, venue, departmentId));
}

type ResolveTimesArguments = { venue: Venue; departmentId: string; startsAt: Date; request: ShiftRequest };

async function resolveTimes(
  tx: Prisma.TransactionClient,
  { venue, departmentId, startsAt, request }: ResolveTimesArguments,
): Promise<Refused<'invalid_request' | 'shift_no_close'> | { ok: true; times: ShiftTimes }> {
  const endsAt = await resolveEnd(tx, { venue, departmentId, startsAt, request });
  if (!endsAt) {
    return refuse(apiErrorCode.shift_no_close);
  }
  if (shiftTimesIssue(startsAt, endsAt)) {
    return refuse(apiErrorCode.invalid_request);
  }
  return { ok: true, times: { staffMemberId: request.staffMemberId, startsAt, endsAt } };
}

function startInWeek(venue: Venue, weekStart: string, request: ShiftRequest): Date | null {
  const startsAt = new Date(request.startsAt);
  return weekStartOf(startsAt, venue.timeZone) === weekStart ? startsAt : null;
}

type FindRoleForShiftArguments = {
  venueId: string;
  staffMemberId: string;
  roleId: string | null;
  roleTheShiftHas?: string | undefined;
};

async function findRoleForShift(
  tx: Prisma.TransactionClient,
  { venueId, staffMemberId, roleId, roleTheShiftHas }: FindRoleForShiftArguments,
) {
  if (!roleId) {
    return findUsualRole(tx, staffMemberId);
  }
  if (roleId === roleTheShiftHas) {
    return findRole(tx, { venueId, id: roleId });
  }
  return findActiveRole(tx, { venueId, id: roleId });
}

type LockStaffMemberAndFindRoleArguments = {
  venueId: string;
  request: ShiftRequest;
  roleTheShiftHas?: string | undefined;
};

async function lockStaffMemberAndFindRole(
  tx: Prisma.TransactionClient,
  { venueId, request, roleTheShiftHas }: LockStaffMemberAndFindRoleArguments,
) {
  if (!(await lockActiveStaffMemberUntilCommit(tx, { id: request.staffMemberId, venueId }))) {
    return null;
  }
  return findRoleForShift(tx, {
    venueId,
    staffMemberId: request.staffMemberId,
    roleId: request.roleId,
    roleTheShiftHas,
  });
}

type CheckShiftArguments = {
  venue: Venue;
  weekStart: string;
  request: ShiftRequest;
  existing?: { id: string; staffMemberId: string; roleId: string; departmentId: string };
  limit?: ManagerLimit | null;
};

type IsBeyondLimitArguments = Pick<CheckShiftArguments, 'weekStart' | 'request'> & {
  existing: CheckShiftArguments['existing'] | undefined;
  limit: ManagerLimit;
  role: { id: string; departmentId: string };
};

async function isBeyondLimit(
  tx: Prisma.TransactionClient,
  { limit, weekStart, request, existing, role }: IsBeyondLimitArguments,
) {
  if (role.departmentId !== limit.department.id && role.id !== existing?.roleId) {
    return true;
  }
  if (request.staffMemberId === existing?.staffMemberId) {
    return false;
  }
  return !(await mayPutOnRota(tx, { limit, weekStart, staffMemberId: request.staffMemberId }));
}

export async function checkShift(
  tx: Prisma.TransactionClient,
  { venue, weekStart, request, existing, limit }: CheckShiftArguments,
) {
  const startsAt = startInWeek(venue, weekStart, request);
  if (!startsAt) {
    return refuse(apiErrorCode.invalid_request);
  }
  if (request.untilClose) {
    await shareVenueUntilCommit(tx, venue.id);
  }
  const role = await lockStaffMemberAndFindRole(tx, { venueId: venue.id, request, roleTheShiftHas: existing?.roleId });
  if (!role || (limit && (await isBeyondLimit(tx, { limit, weekStart, request, existing, role })))) {
    return refuse(apiErrorCode.not_found);
  }
  const departmentId = existing?.departmentId ?? role.departmentId;
  const resolvedTimes = await resolveTimes(tx, { venue, departmentId, startsAt, request });
  if (!resolvedTimes.ok) {
    return resolvedTimes;
  }
  const { times } = resolvedTimes;
  const overlapping = await findOverlappingShift(tx, times, existing?.id);
  if (overlapping) {
    return refuseOverlap(overlapping, departmentId);
  }
  return { ok: true as const, role, times };
}
