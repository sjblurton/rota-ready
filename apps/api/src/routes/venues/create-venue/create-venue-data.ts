import { departmentNameKey, type CreateVenueRequest } from '@rota-ready/shared';
import { MemberRole } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

type CreateVenueOwnedByArguments = { userId: string; details: CreateVenueRequest; firstDepartmentName: string };

export function createVenueOwnedBy(
  db: DbClient,
  { userId, details, firstDepartmentName }: CreateVenueOwnedByArguments,
) {
  return db.venue.create({
    data: {
      ...details,
      members: { create: { userId, role: MemberRole.owner } },
      departments: { create: { name: firstDepartmentName, nameKey: departmentNameKey(firstDepartmentName) } },
    },
  });
}

export async function isMemberOfAVenue(db: DbClient, userId: string) {
  return (await db.venueMember.count({ where: { userId } })) > 0;
}
