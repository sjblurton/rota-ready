import { apiErrorCode, type ShiftRequest, type ShiftSaveCheck } from '@rota-ready/shared';
import { RotaHistoryKind, type Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { recordRotaHistory, shiftSnapshotOf } from '#src/modules/rota-history/rota-history.js';
import { addRotaRows, findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import type { ManagerLimit } from '#src/modules/shifts/manager-limit.js';
import { checkShift, type SavedShiftResult } from '#src/modules/shifts/shift-check.js';
import { findShiftInWeek } from '#src/modules/shifts/shift-data.js';
import { wasChangedSinceSeen } from '#src/modules/shifts/shift-version.js';
import { updateLiveShift } from './edit-shift-data.js';

type EditShiftResult = SavedShiftResult | Refused<'shift_out_of_date'>;

type CreateEditShiftServiceArguments = { db: Db; clock: Clock };

type EditShiftArguments = {
  venue: Venue;
  userId: string;
  department: RotaDepartment;
  weekStart: string;
  shiftId: string;
  request: ShiftRequest;
  saveCheck: ShiftSaveCheck;
  limit: ManagerLimit | null;
};

export function createEditShiftService({ db, clock }: CreateEditShiftServiceArguments) {
  return async function editShift({
    venue,
    userId,
    department,
    weekStart,
    shiftId,
    request,
    saveCheck,
    limit,
  }: EditShiftArguments): Promise<EditShiftResult> {
    const rota = await findRotaOfWeek(db, { departmentId: department.id, weekStart });
    if (!rota) {
      return refuse(apiErrorCode.not_found);
    }
    return db.$transaction(async (tx): Promise<EditShiftResult> => {
      await lockRotaUntilCommit(tx, rota.id);
      const existing = await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart });
      if (!existing) {
        return refuse(apiErrorCode.not_found);
      }
      if (wasChangedSinceSeen(existing, saveCheck)) {
        return refuse(apiErrorCode.shift_out_of_date);
      }
      const checked = await checkShift(tx, { venue, weekStart, request, existing, limit });
      if (!checked.ok) {
        return checked;
      }
      const { role, times } = checked;
      const heldVersion = saveCheck.version;
      const shift = await updateLiveShift(
        tx,
        { id: existing.id, heldVersion },
        { ...times, untilClose: request.untilClose, roleId: role.id, notes: request.notes, draftRunId: null },
      );
      if (!shift) {
        return refuse(heldVersion === undefined ? apiErrorCode.not_found : apiErrorCode.shift_out_of_date);
      }
      const addedRow = await addRotaRows(tx, existing.rotaId, [times.staffMemberId]);
      await recordRotaHistory(
        tx,
        clock.now(),
        ...(addedRow.count === 1
          ? [
              {
                venueId: venue.id,
                rotaId: existing.rotaId,
                userId,
                kind: RotaHistoryKind.row_added,
                staffMemberId: times.staffMemberId,
              },
            ]
          : []),
        {
          venueId: venue.id,
          rotaId: existing.rotaId,
          userId,
          kind: RotaHistoryKind.shift_edited,
          shiftId: shift.id,
          before: shiftSnapshotOf(existing),
          after: shiftSnapshotOf(shift),
        },
      );
      return { ok: true, rotaStatus: existing.rota.status, shift };
    });
  };
}

export type EditShiftService = ReturnType<typeof createEditShiftService>;
