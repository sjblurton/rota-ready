import { apiErrorCode, type ShiftNeedRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import type { ShiftNeedKey } from '#src/modules/shift-needs/shift-need-data.js';
import { roleRefusal, type ShiftNeedResult } from '#src/modules/shift-needs/shift-need-service.js';
import { updateShiftNeed } from './edit-shift-need-data.js';

export function createEditShiftNeedService({ db }: { db: Db }) {
  return function editShiftNeed(key: ShiftNeedKey, request: ShiftNeedRequest): Promise<ShiftNeedResult> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, key.department.venueId);
      const refused = await roleRefusal(tx, key.department, request.roleId);
      if (refused) {
        return refused;
      }
      const shiftNeed = await updateShiftNeed(tx, key, request);
      if (!shiftNeed) {
        return refuse(apiErrorCode.not_found);
      }
      return { ok: true as const, shiftNeed };
    });
  };
}

export type EditShiftNeedService = ReturnType<typeof createEditShiftNeedService>;
