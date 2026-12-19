import type { DbClient } from '#src/lib/db.js';

export function findVenuesOfUser(db: DbClient, userId: string) {
  return db.venueMember.findMany({
    where: { userId },
    select: { role: true, venue: true },
    orderBy: { venue: { createdAt: 'asc' } },
  });
}
