import type { UnavailableEveryWeek } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import {
  unavailableEveryWeekColumns,
  unavailableEveryWeekOf,
} from '#src/features/unavailable-every-week/unavailable-every-week-data.js';

export async function findUnavailableEveryWeekOfVenue(db: DbClient, venueId: string): Promise<UnavailableEveryWeek[]> {
  const rows = await db.unavailableEveryWeek.findMany({
    where: { staffMember: { venueId, archivedAt: null } },
    select: unavailableEveryWeekColumns,
  });
  return rows.map(unavailableEveryWeekOf);
}
