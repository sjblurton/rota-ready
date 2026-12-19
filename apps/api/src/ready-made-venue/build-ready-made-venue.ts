import type { Db } from '#src/lib/db.js';
import { deleteRemovedShiftsOfVenues } from '#src/modules/shift-notifications/shift-notification-data.js';
import { seedRedLion } from './red-lion.js';
import { createSeeder, type SeedOwner } from './seeder.js';

type BuildReadyMadeVenueArgs = { db: Db; staffLinkKey: Buffer; owner: SeedOwner; today: string };

async function removeHalfBuiltVenue(db: Db, venueId: string | null) {
  if (!venueId) return;
  await deleteRemovedShiftsOfVenues(db, { id: venueId });
  await db.venue.delete({ where: { id: venueId } });
}

export async function buildReadyMadeVenue({ db, staffLinkKey, owner, today }: BuildReadyMadeVenueArgs) {
  const seeder = createSeeder({ db, staffLinkKey });
  try {
    return await seedRedLion(seeder, { owner, today });
  } catch (error) {
    await removeHalfBuiltVenue(db, seeder.venueBuilt());
    throw error;
  }
}
