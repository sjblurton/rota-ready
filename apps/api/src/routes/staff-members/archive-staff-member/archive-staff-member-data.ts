import type { DbClient } from '#src/lib/db.js';

export async function hasShiftEndingAfter(db: DbClient, staffMemberId: string, instant: Date) {
  const shift = await db.shift.findFirst({ where: { staffMemberId, deletedAt: null, endsAt: { gt: instant } } });
  return shift !== null;
}
