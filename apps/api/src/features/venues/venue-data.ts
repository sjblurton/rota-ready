import { departmentNameKey, type CreateVenueRequest } from '@rota-ready/shared';
import { MemberRole, type Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { firstDepartmentFirst } from '#src/features/departments/department-data.js';

const withFirstDepartmentCloseDown = {
  departments: {
    where: { archivedAt: null },
    orderBy: [...firstDepartmentFirst],
    take: 1,
    select: { closeDownMinutes: true },
  },
} satisfies Prisma.VenueInclude;

export type VenueWithCloseDown = Prisma.VenueGetPayload<{ include: typeof withFirstDepartmentCloseDown }>;

export function createVenueOwnedBy(
  db: DbClient,
  userId: string,
  details: CreateVenueRequest,
  firstDepartmentName: string,
) {
  return db.venue.create({
    data: {
      ...details,
      members: { create: { userId, role: MemberRole.owner } },
      departments: { create: { name: firstDepartmentName, nameKey: departmentNameKey(firstDepartmentName) } },
    },
    include: withFirstDepartmentCloseDown,
  });
}

export function findVenuesOfUser(db: DbClient, userId: string) {
  return db.venue.findMany({
    where: { members: { some: { userId } } },
    orderBy: { createdAt: 'asc' },
    include: withFirstDepartmentCloseDown,
  });
}

export async function isMemberOfAVenue(db: DbClient, userId: string) {
  return (await db.venueMember.count({ where: { userId } })) > 0;
}

export async function renameVenue(db: DbClient, venueId: string, name: string) {
  await db.venue.update({ where: { id: venueId }, data: { name } });
}

export function findVenueWithCloseDown(db: DbClient, venueId: string) {
  return db.venue.findUniqueOrThrow({ where: { id: venueId }, include: withFirstDepartmentCloseDown });
}

export function findVenueMembership(db: DbClient, userId: string, venueId: string) {
  return db.venueMember.findUnique({
    where: { userId_venueId: { userId, venueId } },
    include: { venue: { include: withFirstDepartmentCloseDown } },
  });
}

export async function lockVenueUntilCommit(tx: Prisma.TransactionClient, venueId: string) {
  await tx.$queryRaw`SELECT 1 FROM venues WHERE id = ${venueId}::uuid FOR NO KEY UPDATE`;
}

export async function shareVenueUntilCommit(tx: Prisma.TransactionClient, venueId: string) {
  await tx.$queryRaw`SELECT 1 FROM venues WHERE id = ${venueId}::uuid FOR SHARE`;
}
