import { DepartmentAccessLevel, MemberRole } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { createSeeder, type SeedOwner } from '#src/dev-seed/seeder/dev-seeder.js';

type SeedManagerOfVenueOwnedByArguments = { db: Db; staffLinkKey: Buffer };

export async function seedManagerOfVenueOwnedBy(
  { db, staffLinkKey }: SeedManagerOfVenueOwnedByArguments,
  owner: SeedOwner,
  manager: SeedOwner,
) {
  const venue = await db.venue.findFirstOrThrow({
    where: { members: { some: { userId: owner.id, role: MemberRole.owner } } },
  });
  const seeder = createSeeder({ db, staffLinkKey });
  await seeder.addManager(venue, manager);
  await seeder.giveDepartmentAccess(manager, await seeder.firstDepartmentOf(venue), DepartmentAccessLevel.view);
}
