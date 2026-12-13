import { apiErrorCode, type ShiftRequest } from '@rota-ready/shared';
import { ShiftResponse, type Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { addRotaRows, findRotaOfWeek, lockRotaUntilCommit, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { checkShift, type SavedShiftResult } from '#src/modules/shifts/shift-check.js';
import { findShiftInWeek, type NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
import { updateLiveShift } from './edit-shift-data.js';

function shownEndMoved(before: NotifiedShiftTimes, after: NotifiedShiftTimes) {
  if (before.untilClose || after.untilClose) return before.untilClose !== after.untilClose;
  return before.endsAt.getTime() !== after.endsAt.getTime();
}

function editResetsResponse(before: NotifiedShiftTimes, after: NotifiedShiftTimes) {
  return (
    before.staffMemberId !== after.staffMemberId ||
    before.startsAt.getTime() !== after.startsAt.getTime() ||
    shownEndMoved(before, after)
  );
}

export function createEditShiftService({ db }: { db: Db }) {
  return async function editShift(
    venue: Venue,
    department: RotaDepartment,
    weekStart: string,
    shiftId: string,
    request: ShiftRequest,
  ): Promise<SavedShiftResult> {
    const rota = await findRotaOfWeek(db, department.id, weekStart);
    if (!rota) return refuse(apiErrorCode.not_found);
    return db.$transaction(async (tx): Promise<SavedShiftResult> => {
      await lockRotaUntilCommit(tx, rota.id);
      const existing = await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart });
      if (!existing) return refuse(apiErrorCode.not_found);
      const checked = await checkShift(tx, venue, weekStart, request, existing);
      if (!checked.ok) return checked;
      const { role, times } = checked;
      const resetResponse = editResetsResponse(existing, { ...times, untilClose: request.untilClose })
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
  };
}

export type EditShiftService = ReturnType<typeof createEditShiftService>;
