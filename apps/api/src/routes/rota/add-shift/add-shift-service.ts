import type { ShiftRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { addShiftsToRota } from '#src/modules/shifts/shift-addition.js';
import type { ManagerLimit } from '#src/modules/shifts/manager-limit.js';
import { checkShift, type SavedShiftResult } from '#src/modules/shifts/shift-check.js';

type CreateAddShiftServiceArguments = { db: Db; clock: Clock };

type AddShiftArguments = {
  venue: Venue;
  userId: string;
  weekStart: string;
  request: ShiftRequest;
  limit: ManagerLimit | null;
};

export function createAddShiftService({ db, clock }: CreateAddShiftServiceArguments) {
  return async function addShift({
    venue,
    userId,
    weekStart,
    request,
    limit,
  }: AddShiftArguments): Promise<SavedShiftResult> {
    return db.$transaction(async (tx): Promise<SavedShiftResult> => {
      const checked = await checkShift(tx, { venue, weekStart, request, limit });
      if (!checked.ok) {
        return checked;
      }
      const { role, times } = checked;
      const { rotaStatus, added } = await addShiftsToRota(tx, {
        venue,
        userId,
        departmentId: role.departmentId,
        weekStart,
        staffMemberId: times.staffMemberId,
        shifts: [{ ...times, untilClose: request.untilClose, roleId: role.id, notes: request.notes }],
        now: clock.now(),
      });
      const [shift] = added;
      return { ok: true, rotaStatus, shift };
    });
  };
}

export type AddShiftService = ReturnType<typeof createAddShiftService>;
