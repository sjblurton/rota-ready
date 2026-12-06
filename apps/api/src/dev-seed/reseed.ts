import { MemberRole } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { createSeeder, type SeedOwner, type VenueSeed } from './seeder.js';

export async function reseedVenueOf(
  { db, staffLinkKey }: { db: Db; staffLinkKey: Buffer },
  owner: SeedOwner,
  seedVenue: VenueSeed,
  today: string,
) {
  await db.bankHolidayCopy.deleteMany();
  await db.venue.deleteMany({ where: { members: { some: { userId: owner.id, role: MemberRole.owner } } } });
  await seedVenue(createSeeder({ db, staffLinkKey }), owner, today);
}
