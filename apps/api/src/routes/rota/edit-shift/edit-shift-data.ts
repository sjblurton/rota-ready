import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { withShiftRole } from '#src/modules/shifts/shift-data.js';

export function updateLiveShift(db: DbClient, id: string, data: Prisma.ShiftUncheckedUpdateInput) {
  return db.shift.update({
    where: { id, deletedAt: null },
    data: { ...data, version: { increment: 1 } },
    include: withShiftRole,
  });
}
