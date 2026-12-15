import { usageKind } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export function findVenuesWithPlan(db: DbClient) {
  return db.venue.findMany({ select: { id: true, name: true, plan: true }, orderBy: { name: 'asc' } });
}

export async function findLastActiveByVenue(db: DbClient) {
  const rows = await db.usageRecord.groupBy({
    by: ['venueId'],
    where: { venueId: { not: null } },
    _max: { occurredAt: true },
  });
  return new Map(rows.map((row) => [row.venueId, row._max.occurredAt]));
}

export async function countRecordsByVenueSince(db: DbClient, since: Date) {
  const rows = await db.usageRecord.groupBy({
    by: ['venueId'],
    where: { kind: usageKind.event, venueId: { not: null }, occurredAt: { gte: since } },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row.venueId, row._count._all]));
}
