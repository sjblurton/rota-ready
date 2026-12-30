import { usageKind } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { findDemoTemplateOwnerIds } from '#src/modules/demo-templates/demo-template-data.js';

export async function findVenuesWithPlan(db: DbClient) {
  const templateOwnerIds = await findDemoTemplateOwnerIds(db);
  return db.venue.findMany({
    where: { members: { none: { userId: { in: templateOwnerIds } } } },
    select: { id: true, name: true, plan: true },
    orderBy: { name: 'asc' },
  });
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
