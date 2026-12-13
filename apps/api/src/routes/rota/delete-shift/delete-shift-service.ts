import { apiErrorCode } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { findShiftInWeek } from '#src/modules/shifts/shift-data.js';
import { deleteShift } from '#src/modules/shifts/shift-deletion.js';

export function createDeleteShiftService({ db, clock }: { db: Db; clock: Clock }) {
  return async function deleteOneShift(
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
  };
}

export type DeleteShiftService = ReturnType<typeof createDeleteShiftService>;
