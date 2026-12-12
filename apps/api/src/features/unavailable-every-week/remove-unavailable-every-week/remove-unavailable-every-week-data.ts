import type { DbClient } from '#src/lib/db.js';

export interface UnavailableEveryWeekKey {
  id: string;
  staffMemberId: string;
  venueId: string;
}

export async function deleteUnavailableEveryWeek(
  db: DbClient,
  { id, staffMemberId, venueId }: UnavailableEveryWeekKey,
) {
  const { count } = await db.unavailableEveryWeek.deleteMany({
    where: { id, staffMemberId, staffMember: { venueId, archivedAt: null } },
  });
  return count === 1;
}
