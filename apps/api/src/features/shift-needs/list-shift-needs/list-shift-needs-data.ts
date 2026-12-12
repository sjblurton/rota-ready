import type { ShiftNeed } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { ofActiveRoleIn, shiftNeedColumns, shiftNeedOf } from '#src/features/shift-needs/shift-need-data.js';

export async function findShiftNeedsOfDepartment(db: DbClient, department: DepartmentKey): Promise<ShiftNeed[]> {
  const rows = await db.shiftNeed.findMany({
    where: ofActiveRoleIn(department),
    orderBy: [{ weekday: 'asc' }, { startsAt: { sort: 'asc', nulls: 'first' } }, { createdAt: 'asc' }],
    select: shiftNeedColumns,
  });
  return rows.map(shiftNeedOf);
}
