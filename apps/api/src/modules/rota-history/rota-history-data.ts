import type { Prisma, RotaHistoryKind } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

export interface RotaHistoryRecord {
  venueId: string;
  rotaId: string;
  userId: string;
  kind: RotaHistoryKind;
  shiftId?: string;
  staffMemberId?: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
}

export async function addRotaHistory(db: DbClient, records: RotaHistoryRecord[], occurredAt: Date) {
  await db.rotaHistoryEntry.createMany({ data: records.map((record) => ({ ...record, occurredAt })) });
}

export async function deleteRotaHistoryOlderThan(db: DbClient, cutoff: Date, batchSize: number) {
  const old = await db.rotaHistoryEntry.findMany({
    where: { occurredAt: { lt: cutoff } },
    select: { id: true },
    take: batchSize,
  });
  await db.rotaHistoryEntry.deleteMany({ where: { id: { in: old.map(({ id }) => id) } } });
}
