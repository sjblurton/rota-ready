import { MemberRole } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { deleteRemovedShiftsOfVenues } from '#src/modules/shift-notifications/shift-notification-data.js';
import { createSeeder, type SeedOwner, type VenueSeed } from './dev-seeder.js';

type ReseedVenueOfArgs1 = { owner: SeedOwner; seedVenue: VenueSeed; today: string };

type ReseedVenueOfArgs0 = { db: Db; staffLinkKey: Buffer };

export async function reseedVenueOf(
  { db, staffLinkKey }: ReseedVenueOfArgs0,
  { owner, seedVenue, today }: ReseedVenueOfArgs1,
) {
  await db.bankHolidayCopy.deleteMany();
  const ownedBy = { members: { some: { userId: owner.id, role: MemberRole.owner } } };
  await deleteRemovedShiftsOfVenues(db, ownedBy);
  await db.venue.deleteMany({ where: ownedBy });
  await seedVenue(createSeeder({ db, staffLinkKey }), owner, today);
}
