import { RotaHistoryKind } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

type FindRowChangesSinceArguments = { rotaId: string; since: Date };

export function findRowChangesSince(db: DbClient, { rotaId, since }: FindRowChangesSinceArguments) {
  return db.rotaHistoryEntry.findMany({
    where: {
      rotaId,
      occurredAt: { gt: since },
      kind: { in: [RotaHistoryKind.row_added, RotaHistoryKind.row_removed] },
    },
    orderBy: { occurredAt: 'asc' },
    select: { kind: true, staffMemberId: true },
  });
}

export function findLastSentUpdates(db: DbClient, rotaId: string) {
  return db.rotaHistoryEntry.findFirst({
    where: { rotaId, kind: RotaHistoryKind.updates_sent },
    orderBy: { occurredAt: 'desc' },
    select: { occurredAt: true },
  });
}
