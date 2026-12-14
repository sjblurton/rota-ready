import { ERROR_GROUPS_SHOWN } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

export function findRecentErrorGroups(db: DbClient) {
  return db.errorGroup.findMany({ orderBy: { lastSeenAt: 'desc' }, take: ERROR_GROUPS_SHOWN });
}
