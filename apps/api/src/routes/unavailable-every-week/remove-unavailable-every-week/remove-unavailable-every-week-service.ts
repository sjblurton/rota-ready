import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { deleteUnavailableEveryWeek, type UnavailableEveryWeekKey } from './remove-unavailable-every-week-data.js';

export function createRemoveUnavailableEveryWeekService({ db }: { db: Db }) {
  return async function removeUnavailableEveryWeek(
    key: UnavailableEveryWeekKey,
  ): Promise<Refused<'not_found'> | { ok: true }> {
    if (!(await deleteUnavailableEveryWeek(db, key))) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true };
  };
}

export type RemoveUnavailableEveryWeekService = ReturnType<typeof createRemoveUnavailableEveryWeekService>;
