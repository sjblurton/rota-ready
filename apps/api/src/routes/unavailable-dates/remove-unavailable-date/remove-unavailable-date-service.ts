import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { deleteUnavailableDate, type UnavailableDateKey } from './remove-unavailable-date-data.js';

export function createRemoveUnavailableDateService({ db }: { db: Db }) {
  return async function removeUnavailableDate(key: UnavailableDateKey): Promise<Refused<'not_found'> | { ok: true }> {
    if (!(await deleteUnavailableDate(db, key))) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true };
  };
}

export type RemoveUnavailableDateService = ReturnType<typeof createRemoveUnavailableDateService>;
