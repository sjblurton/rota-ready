import { ERROR_OCCURRENCES_SHOWN } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export function findErrorGroup(db: DbClient, groupId: string) {
  return db.errorGroup.findUnique({ where: { id: groupId } });
}

export function findLatestOccurrences(db: DbClient, groupId: string) {
  return db.errorOccurrence.findMany({
    where: { groupId },
    orderBy: { occurredAt: 'desc' },
    take: ERROR_OCCURRENCES_SHOWN,
  });
}
