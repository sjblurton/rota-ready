import { apiErrorCode, type ShiftSaveCheck } from '@rota-ready/shared';
import { RotaHistoryKind } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
import { findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findShiftInWeek } from '#src/modules/shifts/shift-data.js';
import { deleteShift } from '#src/modules/shifts/shift-deletion.js';
import { versionToHold, wasChangedSinceSeen } from '#src/modules/shifts/shift-version.js';

type CreateDeleteShiftServiceArguments = { db: Db; clock: Clock };

type DeleteOneShiftArguments = {
  venueId: string;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  shiftId: string;
  saveCheck: ShiftSaveCheck;
};

export function createDeleteShiftService({ db, clock }: CreateDeleteShiftServiceArguments) {
  return async function deleteOneShift({
    venueId,
    userId,
    department,
    weekStart,
    shiftId,
    saveCheck,
  }: DeleteOneShiftArguments): Promise<Refused<'not_found' | 'shift_out_of_date'> | { ok: true }> {
    const rota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (!rota) {
      return refuse(apiErrorCode.not_found);
    }
    return db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      const shift = await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart });
      if (!shift) {
        return refuse(apiErrorCode.not_found);
      }
      if (wasChangedSinceSeen(shift, saveCheck)) {
        return refuse(apiErrorCode.shift_out_of_date);
      }
      const now = clock.now();
      if (!(await deleteShift(tx, shift, { now, heldVersion: versionToHold(saveCheck) }))) {
        return refuse(apiErrorCode.shift_out_of_date);
      }
      await recordRotaHistory(tx, now, {
        venueId,
        rotaId: rota.id,
        userId,
        kind: RotaHistoryKind.shift_deleted,
        shiftId: shift.id,
        before: shiftSnapshotOf(shift),
      });
      return { ok: true as const };
    });
  };
}

export type DeleteShiftService = ReturnType<typeof createDeleteShiftService>;
