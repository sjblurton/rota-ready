import type { ShiftNeed, ShiftNeedRequest } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import {
  columnsOf,
  ofActiveRoleIn,
  shiftNeedColumns,
  shiftNeedOf,
  type ShiftNeedKey,
} from '#src/modules/shift-needs/shift-need-data.js';

export async function updateShiftNeed(
  db: DbClient,
  { id, department }: ShiftNeedKey,
  request: ShiftNeedRequest,
): Promise<ShiftNeed | null> {
  const { count } = await db.shiftNeed.updateMany({
    where: { id, ...ofActiveRoleIn(department) },
    data: columnsOf(request),
  });
  if (count === 0) {
    return null;
  }
  return shiftNeedOf(await db.shiftNeed.findUniqueOrThrow({ where: { id }, select: shiftNeedColumns }));
}
