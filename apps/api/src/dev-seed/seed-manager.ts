import { MemberRole } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { createSeeder, type SeedOwner } from './seeder.js';

export async function seedManagerOfVenueOwnedBy(
  { db, staffLinkKey }: { db: Db; staffLinkKey: Buffer },
  owner: SeedOwner,
  manager: SeedOwner,
) {
  const venue = await db.venue.findFirstOrThrow({
    where: { members: { some: { userId: owner.id, role: MemberRole.owner } } },
  });
  await createSeeder({ db, staffLinkKey }).addManager(venue, manager);
}
