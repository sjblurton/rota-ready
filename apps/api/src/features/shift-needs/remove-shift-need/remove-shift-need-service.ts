import { apiErrorCode } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { ShiftNeedKey } from '#src/features/shift-needs/shift-need-data.js';
import { deleteShiftNeed } from './remove-shift-need-data.js';

export function createRemoveShiftNeedService({ db }: { db: Db }) {
  return async function removeShiftNeed(key: ShiftNeedKey): Promise<{ ok: true } | Refused<'not_found'>> {
    if (!(await deleteShiftNeed(db, key))) return refuse(apiErrorCode.not_found);
    return { ok: true };
  };
}

export type RemoveShiftNeedService = ReturnType<typeof createRemoveShiftNeedService>;
