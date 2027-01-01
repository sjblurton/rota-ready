import { apiErrorCode, type ShiftRequest } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import type { ManagerLimit } from '#src/modules/shifts/manager-limit.js';
import { checkShift } from '#src/modules/shifts/shift-check.js';
import { findShiftInWeek } from '#src/modules/shifts/shift-data.js';
import { findShortRestBeforeSaving } from '#src/modules/shifts/rest-warnings.js';

const NOT_SAVED_YET = 'not-saved-yet';

type SavedShift = NonNullable<Awaited<ReturnType<typeof findShiftInWeek>>>;

function keepsSavedEnd(existing: SavedShift, request: ShiftRequest) {
  return (
    existing.untilClose &&
    request.untilClose &&
    existing.staffMemberId === request.staffMemberId &&
    existing.startsAt.getTime() === new Date(request.startsAt).getTime()
  );
}

type CreatePreviewRestWarningsServiceArguments = { db: Db };

type PreviewRestWarningsArguments = {
  venue: Venue;
  department: RotaDepartment;
  weekStart: string;
  request: ShiftRequest;
  shiftId: string | undefined;
  limit: ManagerLimit | null;
};

export function createPreviewRestWarningsService({ db }: CreatePreviewRestWarningsServiceArguments) {
  return async function previewRestWarnings({
    venue,
    department,
    weekStart,
    request,
    shiftId,
    limit,
  }: PreviewRestWarningsArguments) {
    return db.$transaction(async (tx) => {
      const existing = shiftId
        ? await findShiftInWeek(tx, { id: shiftId, departmentId: department.id, weekStart })
        : null;
      if (shiftId && !existing) {
        return refuse(apiErrorCode.not_found);
      }
      if (existing && keepsSavedEnd(existing, request)) {
        const savedRest = await findShortRestBeforeSaving(tx, {
          unsaved: existing,
          weekStart,
          timeZone: venue.timeZone,
        });
        return { ok: true as const, departmentId: existing.departmentId, shortRest: savedRest };
      }
      const checked = await checkShift(tx, { venue, weekStart, request, limit, ...(existing && { existing }) });
      if (
        !checked.ok &&
        (checked.code === apiErrorCode.shift_overlaps || checked.code === apiErrorCode.shift_overlaps_other_department)
      ) {
        return { ok: true as const, departmentId: department.id, shortRest: [] };
      }
      if (!checked.ok) {
        return refuse(checked.code);
      }
      const departmentId = existing?.departmentId ?? checked.role.departmentId;
      const unsaved = { ...checked.times, id: existing?.id ?? NOT_SAVED_YET };
      const shortRest = await findShortRestBeforeSaving(tx, { unsaved, weekStart, timeZone: venue.timeZone });
      return { ok: true as const, departmentId, shortRest };
    });
  };
}

export type PreviewRestWarningsService = ReturnType<typeof createPreviewRestWarningsService>;
