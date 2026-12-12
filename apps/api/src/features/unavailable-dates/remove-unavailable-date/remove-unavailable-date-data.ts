import type { DbClient } from '#src/lib/db.js';

export interface UnavailableDateKey {
  id: string;
  staffMemberId: string;
  venueId: string;
}

export async function deleteUnavailableDate(db: DbClient, { id, staffMemberId, venueId }: UnavailableDateKey) {
  const { count } = await db.unavailableDate.deleteMany({
    where: { id, staffMemberId, staffMember: { venueId, archivedAt: null } },
  });
  return count === 1;
}
