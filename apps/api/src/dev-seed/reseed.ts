import { MemberRole } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { deleteRemovedShiftsOfVenues } from '#src/modules/shift-notifications/shift-notification-data.js';
import { createSeeder, type SeedOwner, type VenueSeed } from '#src/dev-seed/seeder/dev-seeder.js';

type SeedRequest = { owner: SeedOwner; seedVenue: VenueSeed; today: string };

type SeedStore = { db: Db; staffLinkKey: Buffer };

export async function reseedVenueOf({ db, staffLinkKey }: SeedStore, { owner, seedVenue, today }: SeedRequest) {
  await db.bankHolidayCopy.deleteMany();
  const ownedBy = { members: { some: { userId: owner.id, role: MemberRole.owner } } };
  await deleteRemovedShiftsOfVenues(db, ownedBy);
  await db.venue.deleteMany({ where: ownedBy });
  await seedVenue(createSeeder({ db, staffLinkKey }), owner, today);
}
