import type { ShiftRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { addRotaRows, findOrStartRota } from '#src/modules/rotas/rota-data.js';
import { checkShift, type SavedShiftResult } from '#src/modules/shifts/shift-check.js';
import { createShift } from './add-shift-data.js';

export function createAddShiftService({ db }: { db: Db }) {
  return async function addShift(venue: Venue, weekStart: string, request: ShiftRequest): Promise<SavedShiftResult> {
    return db.$transaction(async (tx): Promise<SavedShiftResult> => {
      const checked = await checkShift(tx, venue, weekStart, request);
      if (!checked.ok) return checked;
      const { role, times } = checked;
      const department = { id: role.departmentId, venueId: venue.id };
      const rota = await findOrStartRota(tx, department, weekStart);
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
  };
}

export type AddShiftService = ReturnType<typeof createAddShiftService>;
