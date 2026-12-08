import {
  apiErrorCode,
  shiftTimesIssue,
  untilCloseEndsAt,
  weekStartOf,
  type ShiftRequest,
  type DepartmentClose,
} from '@rota-ready/shared';
import {
  RotaStatus,
  ShiftResponse,
  type Prisma,
  type Shift,
  type Venue,
} from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import {
  findUsualRole,
  lockActiveStaffMemberUntilCommit,
} from '#src/features/staff-members/staff-member-data.js';
import { findActiveRole, findRole } from '#src/features/roles/role-data.js';
import { findDepartmentClose, findDepartmentCloseOf } from '#src/features/opening-hours/opening-hours-data.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { findVenue, lockVenueUntilCommit, shareVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  addRotaRows,
  findOrStartRota,
  findRotaOfWeek,
  lockRotaUntilCommit,
  type RotaDepartment,
} from './rota-data.js';
import {
  createShift,
  hardDeleteShift,
  softDeleteShift,
  findShiftInWeek,
  findUntilCloseShiftsStartingAfter,
  type HoursOwner,
  findOverlappingShift,
  moveShiftEnd,
  updateLiveShift,
  type NotifiedShiftTimes,
  type OverlappingShift,
  type ShiftTimes,
  type ShiftWithRole,
} from './shift-data.js';

export type OverlapInOtherDepartment = Refused<'shift_overlaps_other_department'> & {
  otherDepartmentShift: NotifiedShiftTimes & { department: string };
};

type ShiftResult =
  | { ok: true; shift: ShiftWithRole; rotaStatus: RotaStatus }
  | Refused<'not_found' | 'invalid_request' | 'shift_overlaps' | 'shift_no_close'>
  | OverlapInOtherDepartment;

function refuseOverlap(overlapping: OverlappingShift, departmentId: string) {
  if (overlapping.departmentId === departmentId) return refuse(apiErrorCode.shift_overlaps);
  const { staffMemberId, startsAt, endsAt, untilClose, department } = overlapping;
  return {
    ...refuse(apiErrorCode.shift_overlaps_other_department),
    otherDepartmentShift: { staffMemberId, startsAt, endsAt, untilClose, department: department.name },
  };
}

function shownEndChanged(before: NotifiedShiftTimes, after: NotifiedShiftTimes) {
  if (before.untilClose || after.untilClose) return before.untilClose !== after.untilClose;
  return before.endsAt.getTime() !== after.endsAt.getTime();
}

function detailsChanged(before: NotifiedShiftTimes, after: NotifiedShiftTimes) {
  return (
    before.staffMemberId !== after.staffMemberId ||
    before.startsAt.getTime() !== after.startsAt.getTime() ||
    shownEndChanged(before, after)
  );
}

export function notifiedTimesOf({
  notifiedStaffMemberId,
  notifiedStartsAt,
  notifiedEndsAt,
  notifiedUntilClose,
}: Shift): NotifiedShiftTimes | null {
  if (notifiedStaffMemberId === null || notifiedStartsAt === null || notifiedEndsAt === null) {
    return null;
  }
  return {
    staffMemberId: notifiedStaffMemberId,
    startsAt: notifiedStartsAt,
    endsAt: notifiedEndsAt,
    untilClose: notifiedUntilClose,
  };
}

export function isChangedShift(shift: Shift, rotaStatus: RotaStatus) {
  if (rotaStatus !== RotaStatus.published) return false;
  const notified = notifiedTimesOf(shift);
  return notified === null || detailsChanged(notified, shift);
}

export function isRemovedShift(shift: Shift) {
  const notified = notifiedTimesOf(shift);
  return (
    notified !== null &&
    (shift.deletedAt !== null || notified.staffMemberId !== shift.staffMemberId)
  );
}

export function isChangedOrRemovedShift(shift: Shift, rotaStatus: RotaStatus) {
  return (shift.deletedAt === null && isChangedShift(shift, rotaStatus)) || isRemovedShift(shift);
}

export function isChangedPublishedShift(shift: Shift) {
  return isChangedShift(shift, RotaStatus.published);
}

export function previousTimesShownWith(shift: Shift) {
  const {
    staffMemberId,
    notifiedStaffMemberId,
    previousStaffMemberId,
    previousStartsAt,
    previousEndsAt,
    previousUntilClose,
  } = shift;
  const notifiedSinceSent =
    notifiedStaffMemberId === staffMemberId && previousStaffMemberId === staffMemberId;
  if (!notifiedSinceSent || !previousStartsAt || !previousEndsAt) return null;
  if (isChangedPublishedShift(shift)) return null;
  return { startsAt: previousStartsAt, endsAt: previousEndsAt, untilClose: previousUntilClose };
}

export async function deleteShift(tx: Prisma.TransactionClient, shift: Shift, now: Date) {
  if (notifiedTimesOf(shift)) await softDeleteShift(tx, shift.id, now);
  else await hardDeleteShift(tx, shift.id);
}

function validCloseToEndAt(startsAt: Date, departmentClose: DepartmentClose): Date | null {
  const endsAt = untilCloseEndsAt(startsAt, departmentClose);
  return endsAt && shiftTimesIssue(startsAt, endsAt) === null ? endsAt : null;
}

export function isUntilCloseWithNoCloseTime(
  { untilClose, startsAt }: Pick<Shift, 'untilClose' | 'startsAt'>,
  departmentClose: DepartmentClose,
  now: Date,
) {
  return untilClose && startsAt > now && validCloseToEndAt(startsAt, departmentClose) === null;
}

export async function moveUntilCloseShiftsToClose(
  tx: Prisma.TransactionClient,
  hoursOwner: HoursOwner,
  now: Date,
) {
  const venue = await findVenue(tx, hoursOwner.venueId);
  const upcoming = await findUntilCloseShiftsStartingAfter(tx, hoursOwner, now);
  const closes = new Map<string, DepartmentClose>();
  for (const shift of upcoming) {
    const departmentClose =
      closes.get(shift.departmentId) ?? (await findDepartmentClose(tx, venue, shift.departmentId));
    closes.set(shift.departmentId, departmentClose);
    const endsAt = validCloseToEndAt(shift.startsAt, departmentClose);
    if (endsAt && endsAt.getTime() !== shift.endsAt.getTime()) await moveShiftEnd(tx, shift.id, endsAt);
  }
}

export function changeHoursAndMoveUntilCloseShifts<Changed>(
  db: Db,
  hoursOwner: HoursOwner,
  now: Date,
  change: (tx: Prisma.TransactionClient) => Promise<Changed>,
): Promise<Changed> {
  return db.$transaction(async (tx) => {
    await lockVenueUntilCommit(tx, hoursOwner.venueId);
    const changed = await change(tx);
    await moveUntilCloseShiftsToClose(tx, hoursOwner, now);
    return changed;
  });
}

export function createShiftService({ db, clock }: { db: Db; clock: Clock }) {
  async function resolveEnd(
    tx: Prisma.TransactionClient,
    department: DepartmentKey,
    startsAt: Date,
    request: ShiftRequest,
  ) {
    if (!request.untilClose) return new Date(request.endsAt);
    await shareVenueUntilCommit(tx, department.venueId);
    return untilCloseEndsAt(startsAt, await findDepartmentCloseOf(tx, department));
  }

  async function resolveTimes(
    tx: Prisma.TransactionClient,
    department: DepartmentKey,
    startsAt: Date,
    request: ShiftRequest,
  ): Promise<{ ok: true; times: ShiftTimes } | Refused<'invalid_request' | 'shift_no_close'>> {
    const endsAt = await resolveEnd(tx, department, startsAt, request);
    if (!endsAt) return refuse(apiErrorCode.shift_no_close);
    if (shiftTimesIssue(startsAt, endsAt)) return refuse(apiErrorCode.invalid_request);
    return { ok: true, times: { staffMemberId: request.staffMemberId, startsAt, endsAt } };
  }

  function startInWeek(venue: Venue, weekStart: string, request: ShiftRequest): Date | null {
    const startsAt = new Date(request.startsAt);
    return weekStartOf(startsAt, venue.timeZone) === weekStart ? startsAt : null;
  }

  async function findRoleForShift(
    tx: Prisma.TransactionClient,
    venueId: string,
    staffMemberId: string,
    roleId: string | null,
    roleTheShiftHas?: string,
  ) {
    if (!roleId) return findUsualRole(tx, staffMemberId);
    if (roleId === roleTheShiftHas) return findRole(tx, venueId, roleId);
    return findActiveRole(tx, venueId, roleId);
  }

  async function lockStaffMemberAndFindRole(
    tx: Prisma.TransactionClient,
    venueId: string,
    request: ShiftRequest,
    roleTheShiftHas?: string,
  ) {
    if (!(await lockActiveStaffMemberUntilCommit(tx, { id: request.staffMemberId, venueId }))) return null;
    return findRoleForShift(tx, venueId, request.staffMemberId, request.roleId, roleTheShiftHas);
  }

  async function checkShift(
    tx: Prisma.TransactionClient,
    venue: Venue,
    weekStart: string,
    request: ShiftRequest,
    existing?: { id: string; roleId: string; departmentId: string },
  ) {
    const startsAt = startInWeek(venue, weekStart, request);
    if (!startsAt) return refuse(apiErrorCode.invalid_request);
    const role = await lockStaffMemberAndFindRole(tx, venue.id, request, existing?.roleId);
    if (!role) return refuse(apiErrorCode.not_found);
    const departmentId = existing?.departmentId ?? role.departmentId;
    const resolvedTimes = await resolveTimes(tx, { id: departmentId, venueId: venue.id }, startsAt, request);
    if (!resolvedTimes.ok) return resolvedTimes;
    const { times } = resolvedTimes;
    const overlapping = await findOverlappingShift(tx, times, existing?.id);
    if (overlapping) return refuseOverlap(overlapping, departmentId);
    return { ok: true as const, role, times };
  }

  return {
    async add(venue: Venue, weekStart: string, request: ShiftRequest): Promise<ShiftResult> {
      return db.$transaction(async (tx): Promise<ShiftResult> => {
        const checked = await checkShift(tx, venue, weekStart, request);
        if (!checked.ok) return checked;
        const { role, times } = checked;
        const department = { id: role.departmentId, venueId: venue.id };
        const rota = await findOrStartRota(tx, department, weekStart);
        await addRotaRows(tx, rota.id, [times.staffMemberId]);
        return {
          ok: true,
          rotaStatus: rota.status,
          shift: await createShift(tx, {
            ...times,
            untilClose: request.untilClose,
            roleId: role.id,
            notes: request.notes,
            venueId: venue.id,
            rotaId: rota.id,
            departmentId: rota.departmentId,
          }),
        };
      });
    },

    async edit(
      venue: Venue,
      department: RotaDepartment,
      weekStart: string,
      shiftId: string,
      request: ShiftRequest,
    ): Promise<ShiftResult> {
      const rota = await findRotaOfWeek(db, department.id, weekStart);
      if (!rota) return refuse(apiErrorCode.not_found);
      return db.$transaction(async (tx): Promise<ShiftResult> => {
        await lockRotaUntilCommit(tx, rota.id);
        const existing = await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart });
        if (!existing) return refuse(apiErrorCode.not_found);
        const checked = await checkShift(tx, venue, weekStart, request, existing);
        if (!checked.ok) return checked;
        const { role, times } = checked;
        const resetResponse = detailsChanged(existing, { ...times, untilClose: request.untilClose })
          ? { response: ShiftResponse.pending, declineReason: null, respondedAt: null }
          : {};
        await addRotaRows(tx, existing.rotaId, [times.staffMemberId]);
        return {
          ok: true,
          rotaStatus: existing.rota.status,
          shift: await updateLiveShift(tx, existing.id, {
            ...times,
            untilClose: request.untilClose,
            roleId: role.id,
            notes: request.notes,
            draftRunId: null,
            ...resetResponse,
          }),
        };
      });
    },

    async delete(
      department: RotaDepartment,
      weekStart: string,
      shiftId: string,
    ): Promise<{ ok: true } | Refused<'not_found'>> {
      const rota = await findRotaOfWeek(db, department.id, weekStart);
      if (!rota) return refuse(apiErrorCode.not_found);
      return db.$transaction(async (tx) => {
        await lockRotaUntilCommit(tx, rota.id);
        const shift = await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart });
        if (!shift) return refuse(apiErrorCode.not_found);
        await deleteShift(tx, shift, clock.now());
        return { ok: true as const };
      });
    },
  };
}

export type ShiftService = ReturnType<typeof createShiftService>;
