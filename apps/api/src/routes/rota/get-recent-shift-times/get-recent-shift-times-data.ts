import type { DbClient } from '#src/lib/db.js';

type FindNewestShiftsArguments = { departmentId: string; staffMemberId?: string; take: number };

export function findNewestShifts(db: DbClient, { departmentId, staffMemberId, take }: FindNewestShiftsArguments) {
  return db.shift.findMany({
    where: { departmentId, deletedAt: null, ...(staffMemberId && { staffMemberId }) },
    orderBy: [{ startsAt: 'desc' }, { createdAt: 'desc' }],
    select: { startsAt: true, endsAt: true, untilClose: true },
    take,
  });
}
