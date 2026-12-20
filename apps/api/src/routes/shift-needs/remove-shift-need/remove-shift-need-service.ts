import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { ShiftNeedKey } from '#src/modules/shift-needs/shift-need-data.js';
import { deleteShiftNeed } from './remove-shift-need-data.js';

export function createRemoveShiftNeedService({ db }: { db: Db }) {
  return async function removeShiftNeed(key: ShiftNeedKey): Promise<Refused<'not_found'> | { ok: true }> {
    if (!(await deleteShiftNeed(db, key))) {
      return refuse(apiErrorCode.not_found);
    }
    return { ok: true };
  };
}

export type RemoveShiftNeedService = ReturnType<typeof createRemoveShiftNeedService>;
