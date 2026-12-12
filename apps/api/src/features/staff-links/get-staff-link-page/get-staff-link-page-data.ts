import { RotaStatus } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { withRoleDepartmentAndRota } from '#src/features/staff-links/staff-link-data.js';

export function findPublishedShiftsEndingAfter(
  db: DbClient,
  staffMemberId: string,
  instant: Date,
) {
  return db.shift.findMany({
    where: {
      staffMemberId,
      deletedAt: null,
      rota: { status: RotaStatus.published },
      endsAt: { gt: instant },
    },
    orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
    include: withRoleDepartmentAndRota,
  });
}
