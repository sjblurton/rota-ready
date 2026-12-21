import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { withShiftRole } from '#src/modules/shifts/shift-data.js';

type UpdateLiveShiftArguments = { id: string; heldVersion?: number | undefined };

export async function updateLiveShift(
  db: DbClient,
  { id, heldVersion }: UpdateLiveShiftArguments,
  data: Prisma.ShiftUncheckedUpdateManyInput,
) {
  const { count } = await db.shift.updateMany({
    where: { id, deletedAt: null, ...(heldVersion !== undefined && { version: heldVersion }) },
    data: { ...data, version: { increment: 1 } },
  });
  if (count === 0) {
    return null;
  }
  return db.shift.findUniqueOrThrow({ where: { id }, include: withShiftRole });
}
