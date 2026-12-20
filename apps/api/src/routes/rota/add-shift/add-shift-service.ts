import type { ShiftRequest } from '@rota-ready/shared';
import { RotaHistoryKind, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
import { addRotaRows, findOrStartRota } from '#src/modules/rotas/rota-data.js';
import { checkShift, type SavedShiftResult } from '#src/modules/shifts/shift-check.js';
import { createShift } from './add-shift-data.js';

type CreateAddShiftServiceArguments = { db: Db; clock: Clock };

type AddShiftArguments = {
  venue: Venue;
  userId: string;
  weekStart: string;
  request: ShiftRequest;
};

export function createAddShiftService({ db, clock }: CreateAddShiftServiceArguments) {
  return async function addShift({ venue, userId, weekStart, request }: AddShiftArguments): Promise<SavedShiftResult> {
    return db.$transaction(async (tx): Promise<SavedShiftResult> => {
      const checked = await checkShift(tx, { venue, weekStart, request });
      if (!checked.ok) {
        return checked;
      }
      const { role, times } = checked;
      const department = { id: role.departmentId, venueId: venue.id };
      const rota = await findOrStartRota(tx, department, weekStart);
      const addedRow = await addRotaRows(tx, rota.id, [times.staffMemberId]);
      const shift = await createShift(tx, {
        ...times,
        untilClose: request.untilClose,
        roleId: role.id,
        notes: request.notes,
        venueId: venue.id,
        rotaId: rota.id,
        departmentId: rota.departmentId,
      });
      await recordRotaHistory(
        tx,
        clock.now(),
        ...(addedRow.count === 1
          ? [
              {
                venueId: venue.id,
                rotaId: rota.id,
                userId,
                kind: RotaHistoryKind.row_added,
                staffMemberId: times.staffMemberId,
              },
            ]
          : []),
        {
          venueId: venue.id,
          rotaId: rota.id,
          userId,
          kind: RotaHistoryKind.shift_added,
          shiftId: shift.id,
          after: shiftSnapshotOf(shift),
        },
      );
      return { ok: true, rotaStatus: rota.status, shift };
    });
  };
}

export type AddShiftService = ReturnType<typeof createAddShiftService>;
