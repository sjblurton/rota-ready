import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { publishedShiftOf } from '#src/modules/shifts/shift-data.js';
import { withRoleDepartmentAndRota } from '#src/modules/staff-links/staff-link-data.js';

export async function answerPublishedShiftStartingAfter(
  db: DbClient,
  { staffMemberId, shiftId, instant }: { staffMemberId: string; shiftId: string; instant: Date },
  data: Pick<Prisma.ShiftUpdateManyMutationInput, 'response' | 'declineReason' | 'respondedAt'>,
) {
  const { count } = await db.shift.updateMany({
    where: { ...publishedShiftOf(staffMemberId, shiftId), startsAt: { gt: instant } },
    data,
  });
  return count === 1;
}

export function findShift(db: DbClient, id: string) {
  return db.shift.findUniqueOrThrow({ where: { id }, include: withRoleDepartmentAndRota });
}
