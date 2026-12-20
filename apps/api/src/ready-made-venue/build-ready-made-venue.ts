import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { deleteRemovedShiftsOfVenues } from '#src/modules/shift-notifications/shift-notification-data.js';
import { seedRedLion } from './red-lion.js';
import { createSeeder, type Seeder, type SeedOwner } from './seeder.js';

type Plan = (seeder: Seeder, request: { owner: SeedOwner; today: string }) => Promise<Venue>;

type BuildReadyMadeVenueArguments = {
  db: Db;
  staffLinkKey: Buffer;
  owner: SeedOwner;
  today: string;
  plan?: Plan;
};

async function removeHalfBuiltVenue(db: Db, venueId: string | null) {
  if (!venueId) {
    return;
  }
  await db.$transaction(async (tx) => {
    await deleteRemovedShiftsOfVenues(tx, { id: venueId });
    await tx.venue.delete({ where: { id: venueId } });
  });
}

export async function buildReadyMadeVenue({
  db,
  staffLinkKey,
  owner,
  today,
  plan = seedRedLion,
}: BuildReadyMadeVenueArguments) {
  const seeder = createSeeder({ db, staffLinkKey });
  try {
    return await plan(seeder, { owner, today });
  } catch (error) {
    const cleanedUp = await removeHalfBuiltVenue(db, seeder.venueBuilt())
      .then(() => null)
      .catch((cleanUpError: unknown) => cleanUpError);
    if (cleanedUp) {
      throw new AggregateError([error, cleanedUp], 'Building the Venue failed, and so did removing it', {
        cause: error,
      });
    }
    throw error;
  }
}
