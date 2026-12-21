import type { ErrorKind, ErrorSource } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export interface Occurrence {
  source: ErrorSource;
  kind: ErrorKind;
  message: string;
  stack: string;
  stackMapped: boolean;
  screen: string;
  appVersion: string;
  browser: string;
  venueId: string | null;
  userId: string | null;
  occurredAt: Date;
}

export async function addErrorOccurrence(db: DbClient, occurrence: Occurrence) {
  const { source, message, screen, occurredAt, kind, stack, stackMapped, appVersion, browser, venueId, userId } =
    occurrence;
  const group = await db.errorGroup.upsert({
    where: { source_message_screen: { source, message, screen } },
    create: { source, message, screen, firstSeenAt: occurredAt, lastSeenAt: occurredAt },
    update: { count: { increment: 1 }, lastSeenAt: occurredAt },
  });
  await db.errorOccurrence.create({
    data: { groupId: group.id, kind, stack, stackMapped, appVersion, browser, venueId, userId, occurredAt },
  });
  return { isNewGroup: group.count === 1 };
}

export async function deleteOccurrencesOlderThan(db: DbClient, cutoff: Date, batchSize: number) {
  const old = await db.errorOccurrence.findMany({
    where: { occurredAt: { lt: cutoff } },
    select: { id: true },
    take: batchSize,
  });
  await db.errorOccurrence.deleteMany({ where: { id: { in: old.map(({ id }) => id) } } });
}

export async function deleteGroupsQuietSince(db: DbClient, cutoff: Date, batchSize: number) {
  const quiet = await db.errorGroup.findMany({
    where: { lastSeenAt: { lt: cutoff }, mutedAt: null },
    select: { id: true },
    take: batchSize,
  });
  await db.errorGroup.deleteMany({ where: { id: { in: quiet.map(({ id }) => id) } } });
}
