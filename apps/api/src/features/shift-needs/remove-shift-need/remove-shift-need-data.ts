import type { DbClient } from '#src/lib/db.js';
import { ofActiveRoleIn, type ShiftNeedKey } from '#src/features/shift-needs/shift-need-data.js';

export async function deleteShiftNeed(db: DbClient, { id, department }: ShiftNeedKey): Promise<boolean> {
  const { count } = await db.shiftNeed.deleteMany({ where: { id, ...ofActiveRoleIn(department) } });
  return count === 1;
}
