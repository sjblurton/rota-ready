import {
  apiErrorCode,
  weekStartOf,
  type ShiftDaysRequest,
  type ShiftRequest,
  type RotaStatus,
} from '@rota-ready/shared';
import type { Prisma, Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { ManagerLimit } from '#src/modules/shifts/manager-limit.js';
import { addShiftsToRota, type NewShift } from '#src/modules/shifts/shift-addition.js';
import { checkShift, type SavedShiftResult } from '#src/modules/shifts/shift-check.js';
import type { ShiftWithRole } from '#src/modules/shifts/shift-data.js';
import { findUsualRole } from '#src/modules/staff-members/staff-member-data.js';
import { findSameShift } from './add-shift-days-data.js';

type DayRefusal =
  | Refused<'invalid_request' | 'shift_overlaps' | 'shift_no_close'>
  | Extract<SavedShiftResult, { otherDepartmentShift: unknown }>;

type SavedShift = { shift: ShiftWithRole; rotaStatus: RotaStatus };

type AddShiftDaysResult =
  | Refused<'not_found' | 'invalid_request'>
  | { ok: true; added: SavedShift[]; refused: { startsAt: string; refusal: DayRefusal }[] };

type CheckDayArguments = { venue: Venue; weekStart: string; request: ShiftRequest; limit: ManagerLimit | null };

async function findAlreadyAdded(tx: Prisma.TransactionClient, { venue, request, limit }: CheckDayArguments) {
  const usualRole = request.roleId ? null : await findUsualRole(tx, request.staffMemberId);
  const roleId = request.roleId ?? usualRole?.id;
  if (!roleId) {
    return null;
  }
  return findSameShift(tx, {
    venueId: venue.id,
    staffMemberId: request.staffMemberId,
    startsAt: new Date(request.startsAt),
    endsAt: request.untilClose ? undefined : new Date(request.endsAt),
    untilClose: request.untilClose,
    roleId,
    notes: request.notes,
    ...(limit && { departmentId: limit.department.id }),
  });
}

async function checkDay(tx: Prisma.TransactionClient, day: CheckDayArguments) {
  const checked = await checkShift(tx, day);
  if (checked.ok) {
    return { request: day.request, checked, alreadyAdded: null };
  }
  const isOverlap =
    checked.code === apiErrorCode.shift_overlaps || checked.code === apiErrorCode.shift_overlaps_other_department;
  return { request: day.request, checked, alreadyAdded: isOverlap ? await findAlreadyAdded(tx, day) : null };
}

function withoutDepartment({ departmentId: _, ...shift }: NewShift & { departmentId: string }): NewShift {
  return shift;
}

type CreateAddShiftDaysServiceArguments = { db: Db; clock: Clock };

type AddShiftDaysArguments = {
  venue: Venue;
  userId: string;
  weekStart: string;
  shifts: ShiftDaysRequest['shifts'];
  limit: ManagerLimit | null;
};

export function createAddShiftDaysService({ db, clock }: CreateAddShiftDaysServiceArguments) {
  return async function addShiftDays({
    venue,
    userId,
    weekStart,
    shifts,
    limit,
  }: AddShiftDaysArguments): Promise<AddShiftDaysResult> {
    if (shifts.some(({ startsAt }) => weekStartOf(new Date(startsAt), venue.timeZone) !== weekStart)) {
      return refuse(apiErrorCode.invalid_request);
    }
    return db.$transaction(async (tx): Promise<AddShiftDaysResult> => {
      const days = [];
      for (const request of shifts) {
        days.push(await checkDay(tx, { venue, weekStart, request, limit }));
      }
      const toAdd = [];
      const added: SavedShift[] = [];
      const refused: { startsAt: string; refusal: DayRefusal }[] = [];
      for (const { request, checked, alreadyAdded } of days) {
        if (checked.ok) {
          toAdd.push({
            ...checked.times,
            untilClose: request.untilClose,
            roleId: checked.role.id,
            departmentId: checked.role.departmentId,
            notes: request.notes,
          });
          continue;
        }
        if (checked.code === apiErrorCode.not_found) {
          return refuse(apiErrorCode.not_found);
        }
        if (alreadyAdded) {
          added.push({ shift: alreadyAdded, rotaStatus: alreadyAdded.rota.status });
          continue;
        }
        refused.push({
          startsAt: request.startsAt,
          refusal: 'otherDepartmentShift' in checked ? checked : refuse(checked.code),
        });
      }
      const [first, ...others] = toAdd;
      if (!first) {
        return { ok: true, added, refused };
      }
      const { departmentId, staffMemberId } = first;
      const saved = await addShiftsToRota(tx, {
        venue,
        userId,
        departmentId,
        weekStart,
        staffMemberId,
        shifts: [withoutDepartment(first), ...others.map(withoutDepartment)],
        now: clock.now(),
      });
      added.push(...saved.added.map((shift) => ({ shift, rotaStatus: saved.rotaStatus })));
      return { ok: true, added, refused };
    });
  };
}

export type AddShiftDaysService = ReturnType<typeof createAddShiftDaysService>;
