import type { DbClient } from '#src/lib/db.js';
import { weekStartDate } from '#src/features/rota/rota-data.js';

export function findRotasToAskAbout(db: DbClient, venueId: string, weekStart: string) {
  return db.rota.findMany({
    where: { venueId, weekStart: weekStartDate(weekStart) },
    select: {
      status: true,
      shifts: {
        where: { deletedAt: null },
        orderBy: [{ startsAt: 'asc' }, { createdAt: 'asc' }],
        select: {
          startsAt: true,
          endsAt: true,
          role: { select: { name: true } },
          staffMember: { select: { name: true } },
        },
      },
    },
  });
}
