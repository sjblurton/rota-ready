import type { ShiftNeedRequest } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import { roleRefusal, type ShiftNeedResult } from '#src/modules/shift-needs/shift-need-service.js';
import { createShiftNeed } from './add-shift-need-data.js';

export function createAddShiftNeedService({ db }: { db: Db }) {
  return function addShiftNeed(department: DepartmentKey, request: ShiftNeedRequest): Promise<ShiftNeedResult> {
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, department.venueId);
      const refused = await roleRefusal(tx, department, request.roleId);
      if (refused) {
        return refused;
      }
      return { ok: true as const, shiftNeed: await createShiftNeed(tx, department, request) };
    });
  };
}

export type AddShiftNeedService = ReturnType<typeof createAddShiftNeedService>;
