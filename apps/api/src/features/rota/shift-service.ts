import {
  apiErrorCode,
  shiftTimesIssue,
  untilCloseEndsAt,
  weekStartOf,
  type ShiftRequest,
  type VenueClose,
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
  findActiveStaffMember,
  findUsualRole,
  lockActiveStaffMemberUntilCommit,
} from '#src/features/staff-members/staff-member-data.js';
import { findActiveRole, findRole } from '#src/features/roles/role-data.js';
import { findVenueCloseOf } from '#src/features/opening-hours/opening-hours-data.js';
import { lockVenueUntilCommit, shareVenueUntilCommit } from '#src/features/venues/venue-data.js';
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

function validCloseToEndAt(startsAt: Date, venueClose: VenueClose): Date | null {
  const endsAt = untilCloseEndsAt(startsAt, venueClose);
  return endsAt && shiftTimesIssue(startsAt, endsAt) === null ? endsAt : null;
}

export function isUntilCloseWithNoCloseTime(
  { untilClose, startsAt }: Pick<Shift, 'untilClose' | 'startsAt'>,
  venueClose: VenueClose,
  now: Date,
) {
  return untilClose && startsAt > now && validCloseToEndAt(startsAt, venueClose) === null;
}

export async function moveUntilCloseShiftsToClose(
  tx: Prisma.TransactionClient,
  venueId: string,
  now: Date,
) {
  const venueClose = await findVenueCloseOf(tx, venueId);
  const upcoming = await findUntilCloseShiftsStartingAfter(tx, venueId, now);
  for (const shift of upcoming) {
    const endsAt = validCloseToEndAt(shift.startsAt, venueClose);
    if (endsAt && endsAt.getTime() !== shift.endsAt.getTime()) await moveShiftEnd(tx, shift.id, endsAt);
  }
}

export function changeHoursAndMoveUntilCloseShifts<Changed>(
  db: Db,
  venueId: string,
  now: Date,
  change: (tx: Prisma.TransactionClient) => Promise<Changed>,
): Promise<Changed> {
  return db.$transaction(async (tx) => {
    await lockVenueUntilCommit(tx, venueId);
    const changed = await change(tx);
    await moveUntilCloseShiftsToClose(tx, venueId, now);
    return changed;
  });
}

export function createShiftService({ db, clock }: { db: Db; clock: Clock }) {
  async function resolveEnd(
    tx: Prisma.TransactionClient,
    venueId: string,
    startsAt: Date,
    request: ShiftRequest,
  ) {
    if (!request.untilClose) return new Date(request.endsAt);
    await shareVenueUntilCommit(tx, venueId);
    return untilCloseEndsAt(startsAt, await findVenueCloseOf(tx, venueId));
  }

  async function resolveTimes(
    tx: Prisma.TransactionClient,
    venue: Venue,
    weekStart: string,
    request: ShiftRequest,
  ): Promise<
    { ok: true; times: ShiftTimes } | Refused<'not_found' | 'invalid_request' | 'shift_no_close'>
  > {
    const startsAt = new Date(request.startsAt);
    if (weekStartOf(startsAt, venue.timeZone) !== weekStart) return refuse(apiErrorCode.invalid_request);
    const staffMember = await findActiveStaffMember(tx, {
      id: request.staffMemberId,
      venueId: venue.id,
    });
    if (!staffMember) return refuse(apiErrorCode.not_found);
    const endsAt = await resolveEnd(tx, venue.id, startsAt, request);
    if (!endsAt) return refuse(apiErrorCode.shift_no_close);
    if (shiftTimesIssue(startsAt, endsAt)) return refuse(apiErrorCode.invalid_request);
    return { ok: true, times: { staffMemberId: staffMember.id, startsAt, endsAt } };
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

  async function lockAndResolveRole(
    tx: Prisma.TransactionClient,
    venueId: string,
    times: ShiftTimes,
    roleId: string | null,
    existing?: { id: string; roleId: string; departmentId: string },
  ) {
    if (!(await lockActiveStaffMemberUntilCommit(tx, { id: times.staffMemberId, venueId }))) {
      return refuse(apiErrorCode.not_found);
    }
    const role = await findRoleForShift(tx, venueId, times.staffMemberId, roleId, existing?.roleId);
    if (!role) return refuse(apiErrorCode.not_found);
    const overlapping = await findOverlappingShift(tx, times, existing?.id);
    if (overlapping) return refuseOverlap(overlapping, existing?.departmentId ?? role.departmentId);
    return { ok: true as const, role };
  }

  return {
    async add(venue: Venue, weekStart: string, request: ShiftRequest): Promise<ShiftResult> {
      return db.$transaction(async (tx): Promise<ShiftResult> => {
        const resolvedTimes = await resolveTimes(tx, venue, weekStart, request);
        if (!resolvedTimes.ok) return resolvedTimes;
        const { times } = resolvedTimes;
        const resolved = await lockAndResolveRole(tx, venue.id, times, request.roleId);
        if (!resolved.ok) return resolved;
        const { role } = resolved;
        const rota = await findOrStartRota(tx, { id: role.departmentId, venueId: venue.id }, weekStart);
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
        const resolvedTimes = await resolveTimes(tx, venue, weekStart, request);
        if (!resolvedTimes.ok) return resolvedTimes;
        const { times } = resolvedTimes;
        const resetResponse = detailsChanged(existing, { ...times, untilClose: request.untilClose })
          ? { response: ShiftResponse.pending, declineReason: null, respondedAt: null }
          : {};
        const resolved = await lockAndResolveRole(tx, venue.id, times, request.roleId, existing);
        if (!resolved.ok) return resolved;
        await addRotaRows(tx, existing.rotaId, [times.staffMemberId]);
        return {
          ok: true,
          rotaStatus: existing.rota.status,
          shift: await updateLiveShift(tx, existing.id, {
            ...times,
            untilClose: request.untilClose,
            roleId: resolved.role.id,
            notes: request.notes,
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
