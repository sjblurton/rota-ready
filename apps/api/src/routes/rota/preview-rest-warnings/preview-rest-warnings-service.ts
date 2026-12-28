import { apiErrorCode, type ShiftRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { findRotaOfWeek, type RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { checkShift } from '#src/modules/shifts/shift-check.js';
import { findShiftInWeek } from '#src/modules/shifts/shift-data.js';
import { findShortRestBeforeSaving } from '#src/modules/shifts/rest-warnings.js';

const NOT_SAVED_YET = 'not-saved-yet';

type CreatePreviewRestWarningsServiceArguments = { db: Db };

type PreviewRestWarningsArguments = {
  venue: Venue;
  department: RotaDepartment;
  weekStart: string;
  request: ShiftRequest;
  shiftId: string | undefined;
};

export function createPreviewRestWarningsService({ db }: CreatePreviewRestWarningsServiceArguments) {
  return async function previewRestWarnings({
    venue,
    department,
    weekStart,
    request,
    shiftId,
  }: PreviewRestWarningsArguments) {
    return db.$transaction(async (tx) => {
      const existing = shiftId
        ? await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart })
        : null;
      if (shiftId && !existing) {
        return refuse(apiErrorCode.not_found);
      }
      const checked = await checkShift(tx, { venue, weekStart, request, ...(existing && { existing }) });
      if (!checked.ok) {
        if (
          checked.code === apiErrorCode.shift_overlaps ||
          checked.code === apiErrorCode.shift_overlaps_other_department
        ) {
          return { ok: true as const, departmentId: department.id, shortRest: [] };
        }
        return refuse(checked.code);
      }
      const departmentId = existing?.departmentId ?? checked.role.departmentId;
      const rota = await findRotaOfWeek(tx, { departmentId, weekStart });
      const unsaved = { ...checked.times, id: existing?.id ?? NOT_SAVED_YET, rotaId: rota?.id ?? NOT_SAVED_YET };
      const shortRest = await findShortRestBeforeSaving(tx, { unsaved, weekStart, timeZone: venue.timeZone });
      return { ok: true as const, departmentId, shortRest };
    });
  };
}

export type PreviewRestWarningsService = ReturnType<typeof createPreviewRestWarningsService>;
