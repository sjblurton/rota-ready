import { apiErrorCode } from '@rota-ready/shared';
import { RotaHistoryKind, RotaStatus, type Prisma, type Shift } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
import { findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { deleteShift } from '#src/modules/shifts/shift-deletion.js';
import { findDraftedShiftsStartingAfter } from './clear-drafted-shifts-data.js';

type ClearedShifts = { ok: true; removedShiftIds: string[] };

type RemoveAndRecordArguments = { venueId: string; userId: string; rotaId: string; shifts: Shift[]; now: Date };

async function removeAndRecord(
  tx: Prisma.TransactionClient,
  { venueId, userId, rotaId, shifts, now }: RemoveAndRecordArguments,
) {
  for (const shift of shifts) {
    await deleteShift(tx, shift, { now });
  }
  await recordRotaHistory(tx, now, {
    venueId,
    rotaId,
    userId,
    kind: RotaHistoryKind.shifts_cleared,
    before: { shifts: shifts.map((shift) => ({ shiftId: shift.id, ...shiftSnapshotOf(shift) })) },
  });
}

type CreateClearDraftedShiftsServiceArguments = { db: Db; clock: Clock };

type ClearDraftedShiftsArguments = {
  venueId: string;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  shiftIds: string[];
};

export function createClearDraftedShiftsService({ db, clock }: CreateClearDraftedShiftsServiceArguments) {
  return async function clearDraftedShifts({
    venueId,
    userId,
    department,
    weekStart,
    shiftIds,
  }: ClearDraftedShiftsArguments): Promise<Refused<'rota_already_published'> | ClearedShifts> {
    const week = { departmentId: department.id, weekStart };
    const rota = await findRotaOfWeek(db, week);
    if (!rota) {
      return { ok: true, removedShiftIds: [] };
    }
    return db.$transaction(async (tx) => {
      await lockRotaUntilCommit(tx, rota.id);
      const locked = await findRotaOfWeek(tx, week);
      if (locked?.status === RotaStatus.published) {
        return refuse(apiErrorCode.rota_already_published);
      }
      const now = clock.now();
      const shifts = await findDraftedShiftsStartingAfter(tx, { rotaId: rota.id, shiftIds, after: now });
      if (shifts.length > 0) {
        await removeAndRecord(tx, { venueId, userId, rotaId: rota.id, shifts, now });
      }
      return { ok: true as const, removedShiftIds: shifts.map(({ id }) => id) };
    });
  };
}

export type ClearDraftedShiftsService = ReturnType<typeof createClearDraftedShiftsService>;
