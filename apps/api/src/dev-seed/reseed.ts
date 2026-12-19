import { MemberRole } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { deleteRemovedShiftsOfVenues } from '#src/modules/shift-notifications/shift-notification-data.js';
import { createSeeder, type SeedOwner, type VenueSeed } from './seeder.js';

export async function reseedVenueOf(
  { db, staffLinkKey }: { db: Db; staffLinkKey: Buffer },
  { owner, seedVenue, today }: { owner: SeedOwner; seedVenue: VenueSeed; today: string },
) {
  await db.bankHolidayCopy.deleteMany();
  const ownedBy = { members: { some: { userId: owner.id, role: MemberRole.owner } } };
  await deleteRemovedShiftsOfVenues(db, ownedBy);
  await db.venue.deleteMany({ where: ownedBy });
  await seedVenue(createSeeder({ db, staffLinkKey }), owner, today);
}
