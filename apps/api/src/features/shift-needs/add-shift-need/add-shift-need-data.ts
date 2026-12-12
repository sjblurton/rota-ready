import type { ShiftNeed, ShiftNeedRequest } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { columnsOf, shiftNeedColumns, shiftNeedOf } from '#src/features/shift-needs/shift-need-data.js';

export async function createShiftNeed(
  db: DbClient,
  department: DepartmentKey,
  request: ShiftNeedRequest,
): Promise<ShiftNeed> {
  return shiftNeedOf(
    await db.shiftNeed.create({
      data: { venueId: department.venueId, ...columnsOf(request) },
      select: shiftNeedColumns,
    }),
  );
}
