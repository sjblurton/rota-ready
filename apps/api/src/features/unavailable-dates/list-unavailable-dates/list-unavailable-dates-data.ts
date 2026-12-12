import type { UnavailableDate } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { unavailableDateColumns, unavailableDateOf } from '#src/features/unavailable-dates/unavailable-date-data.js';

export async function findUnavailableDatesOfVenue(db: DbClient, venueId: string): Promise<UnavailableDate[]> {
  const rows = await db.unavailableDate.findMany({
    where: { staffMember: { venueId, archivedAt: null } },
    select: unavailableDateColumns,
  });
  return rows.map(unavailableDateOf);
}
