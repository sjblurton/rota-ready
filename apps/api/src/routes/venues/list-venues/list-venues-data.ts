import type { DbClient } from '#src/lib/db.js';

export function findVenuesOfUser(db: DbClient, userId: string) {
  return db.venue.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: 'asc' },
  });
}
