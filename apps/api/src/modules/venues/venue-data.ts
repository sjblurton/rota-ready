import { memberRole } from '@rota-ready/shared';
import type { Prisma } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

type FindVenueMembershipArguments = { userId: string; venueId: string };

export function findVenueMembership(db: DbClient, { userId, venueId }: FindVenueMembershipArguments) {
  return db.venueMember.findUnique({
    where: { userId_venueId: { userId, venueId } },
    include: { venue: true },
  });
}

export function findVenue(db: DbClient, venueId: string) {
  return db.venue.findUniqueOrThrow({ where: { id: venueId } });
}

export async function lockVenueUntilCommit(tx: Prisma.TransactionClient, venueId: string) {
  await tx.$queryRaw`SELECT 1 FROM venues WHERE id = ${venueId}::uuid FOR NO KEY UPDATE`;
}

export async function shareVenueUntilCommit(tx: Prisma.TransactionClient, venueId: string) {
  await tx.$queryRaw`SELECT 1 FROM venues WHERE id = ${venueId}::uuid FOR SHARE`;
}

export async function venueExists(db: DbClient, venueId: string) {
  return (await db.venue.count({ where: { id: venueId } })) > 0;
}

type AddVenueManagerArguments = { userId: string; venueId: string };

export function addVenueManager(db: DbClient, { userId, venueId }: AddVenueManagerArguments) {
  return db.venueMember.create({ data: { userId, venueId, role: memberRole.manager } });
}
