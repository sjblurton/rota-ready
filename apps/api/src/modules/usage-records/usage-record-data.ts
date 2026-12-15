import type { Plan, UsageKind } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

interface UsageRecordInput {
  kind: UsageKind;
  name: string | null;
  screen: string | null;
  venueId: string | null;
  userId: string | null;
  plan: Plan | null;
  occurredAt: Date;
}

export async function addUsageRecord(db: DbClient, record: UsageRecordInput) {
  await db.usageRecord.create({ data: record });
}

export async function deleteUsageRecordsOlderThan(db: DbClient, cutoff: Date, batchSize: number) {
  const old = await db.usageRecord.findMany({
    where: { occurredAt: { lt: cutoff } },
    select: { id: true },
    take: batchSize,
  });
  await db.usageRecord.deleteMany({ where: { id: { in: old.map(({ id }) => id) } } });
}
