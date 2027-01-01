import { randomUUID } from 'node:crypto';
import {
  addDays,
  apiErrorCode,
  shiftTimesIssue,
  shiftTimesOneWeekLater,
  type DepartmentClose,
  rotaStatus,
} from '@rota-ready/shared';
import { RotaHistoryKind, type Prisma, type Rota, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { recordRotaHistory } from '#src/modules/rota-history/rota-history.js';
import {
  addRotaRows,
  findOrStartRota,
  findRota,
  findRowsOfRota,
  lockRotaUntilCommit,
  type RotaDepartment,
} from '#src/modules/rotas/rota-data.js';
import { findLiveShiftsOfStaffBetween, hasLiveShifts, type ShiftTimes } from '#src/modules/shifts/shift-data.js';
import { closesOf, untilCloseEnd } from '#src/modules/until-close/until-close.js';
import {
  findStaffMemberIdsOfDepartment,
  lockActiveStaffMembersUntilCommit,
} from '#src/modules/staff-members/staff-member-data.js';
import {
  createShifts,
  findLiveShiftsOfActiveStaffInWeek,
  findRowsOfWeek,
  type ShiftToCopy,
} from './copy-last-week-data.js';

type ShiftCopy = ShiftTimes & {
  untilClose: boolean;
  roleId: string;
  notes: string | null;
  venueId: string;
  rotaId: string;
  departmentId: string;
};

async function refuseUnlessEmptyDraft(tx: Prisma.TransactionClient, rotaId: string) {
  const rota = await findRota(tx, rotaId);
  if (rota.status !== rotaStatus.draft) {
    return refuse(apiErrorCode.rota_already_published);
  }
  if (await hasLiveShifts(tx, rotaId)) {
    return refuse(apiErrorCode.rota_has_shifts);
  }
  return null;
}

function copyOneWeekLater(shift: ShiftToCopy, rota: Rota, departmentClose: DepartmentClose): ShiftCopy | null {
  const role = shift.role.archivedAt ? shift.staffMember.usualRole : shift.role;
  if (role.departmentId !== rota.departmentId) {
    return null;
  }
  const times = shiftTimesOneWeekLater(shift, departmentClose.timeZone);
  const endsAt = shift.untilClose ? untilCloseEnd(times.startsAt, departmentClose) : times.endsAt;
  if (!endsAt) {
    return null;
  }
  return {
    staffMemberId: shift.staffMemberId,
    startsAt: times.startsAt,
    endsAt,
    untilClose: shift.untilClose,
    roleId: role.id,
    notes: shift.notes,
    venueId: rota.venueId,
    rotaId: rota.id,
    departmentId: rota.departmentId,
  };
}

function fitsInOneShift(copy: ShiftCopy | null): copy is ShiftCopy {
  return copy !== null && shiftTimesIssue(copy.startsAt, copy.endsAt) === null;
}

function overlaps(a: ShiftTimes, b: ShiftTimes) {
  return a.staffMemberId === b.staffMemberId && a.startsAt < b.endsAt && a.endsAt > b.startsAt;
}

async function withoutClashes(tx: Prisma.TransactionClient, venueId: string, copies: ShiftCopy[]) {
  const staffMemberIds = [...new Set(copies.map(({ staffMemberId }) => staffMemberId))];
  const active = await lockActiveStaffMembersUntilCommit(tx, venueId, staffMemberIds);
  const forActiveStaff = copies.filter(({ staffMemberId }) => active.has(staffMemberId));
  if (forActiveStaff.length === 0) {
    return [];
  }
  const earliestStart = new Date(Math.min(...forActiveStaff.map(({ startsAt }) => startsAt.getTime())));
  const latestEnd = new Date(Math.max(...forActiveStaff.map(({ endsAt }) => endsAt.getTime())));
  const existing = await findLiveShiftsOfStaffBetween(tx, {
    staffMemberIds: [...active],
    from: earliestStart,
    to: latestEnd,
  });
  return forActiveStaff.filter((copy) => existing.every((shift) => !overlaps(copy, shift)));
}

type CreateCopyLastWeekServiceArguments = { db: Db; clock: Clock };

type CopyLastWeekArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
};

export function createCopyLastWeekService({ db, clock }: CreateCopyLastWeekServiceArguments) {
  return async function copyLastWeek({
    venue,
    userId,
    department,
    weekStart,
  }: CopyLastWeekArguments): Promise<
    Refused<'rota_already_published' | 'rota_has_shifts'> | { ok: true; skippedShifts: number }
  > {
    const rota = await findOrStartRota(db, department, weekStart);
    return db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      const refused = await refuseUnlessEmptyDraft(tx, rota.id);
      if (refused) {
        return refused;
      }

      const lastWeekStart = addDays(weekStart, -7);
      const lastWeek = await findLiveShiftsOfActiveStaffInWeek(tx, {
        departmentId: department.id,
        weekStart: lastWeekStart,
      });
      const lastWeekRows = await findRowsOfWeek(tx, department, lastWeekStart);
      const departmentStaff = await findStaffMemberIdsOfDepartment(tx, department.id);
      const activeToList = await lockActiveStaffMembersUntilCommit(tx, venue.id, [...lastWeekRows, ...departmentStaff]);
      const departmentClose = await closesOf(tx, venue, department.id);
      const copies = lastWeek.map((shift) => copyOneWeekLater(shift, rota, departmentClose)).filter(fitsInOneShift);
      const withoutIds = await withoutClashes(tx, venue.id, copies);
      const toCreate = withoutIds.map((copy) => ({ ...copy, id: randomUUID() }));
      const rowsBefore = new Set(await findRowsOfRota(tx, rota.id));
      const rowStaffMemberIds = [...new Set([...activeToList, ...toCreate.map(({ staffMemberId }) => staffMemberId)])];
      await addRotaRows(tx, rota.id, rowStaffMemberIds);
      await createShifts(tx, toCreate);
      await recordRotaHistory(tx, clock.now(), {
        venueId: venue.id,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.copied_last_week,
        after: {
          rowStaffMemberIds: rowStaffMemberIds.filter((id) => !rowsBefore.has(id)),
          shifts: toCreate.map(({ id, staffMemberId, roleId, startsAt, endsAt, untilClose, notes }) => ({
            shiftId: id,
            staffMemberId,
            roleId,
            startsAt: startsAt.toISOString(),
            endsAt: endsAt.toISOString(),
            untilClose,
            notes,
          })),
        },
      });

      return { ok: true as const, skippedShifts: lastWeek.length - toCreate.length };
    });
  };
}

export type CopyLastWeekService = ReturnType<typeof createCopyLastWeekService>;
