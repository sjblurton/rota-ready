import { ERROR_GROUPS_SHOWN } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export async function findRecentErrorGroupsInVenue(db: DbClient, venueId: string) {
  const inVenue = await db.errorOccurrence.groupBy({
    by: ['groupId'],
    where: { venueId },
    _count: { _all: true },
    _min: { occurredAt: true },
    _max: { occurredAt: true },
    orderBy: { _max: { occurredAt: 'desc' } },
    take: ERROR_GROUPS_SHOWN,
  });
  const groups = await db.errorGroup.findMany({ where: { id: { in: inVenue.map(({ groupId }) => groupId) } } });
  return inVenue.flatMap((row) => {
    const group = groups.find(({ id }) => id === row.groupId);
    const firstSeenAt = row._min.occurredAt;
    const lastSeenAt = row._max.occurredAt;
    return group && firstSeenAt && lastSeenAt ? [{ ...group, count: row._count._all, firstSeenAt, lastSeenAt }] : [];
  });
}
