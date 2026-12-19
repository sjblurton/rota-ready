import { ROTA_HISTORY_RETENTION_MONTHS } from '@rota-ready/shared';
import type { Shift } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';
import { addRotaHistory, deleteRotaHistoryOlderThan, type RotaHistoryRecord } from './rota-history-data.js';

const OLD_ENTRIES_DELETED_PER_SAVE = 50;

export function shiftSnapshotOf({
  staffMemberId,
  roleId,
  startsAt,
  endsAt,
  untilClose,
  notes,
}: Pick<Shift, 'staffMemberId' | 'roleId' | 'startsAt' | 'endsAt' | 'untilClose' | 'notes'>) {
  return { staffMemberId, roleId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose, notes };
}

export function rotaHistoryCutoff(now: Date) {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - ROTA_HISTORY_RETENTION_MONTHS);
  return cutoff;
}

export async function recordRotaHistory(db: DbClient, now: Date, ...records: RotaHistoryRecord[]) {
  await addRotaHistory(db, records, now);
  await deleteRotaHistoryOlderThan(db, rotaHistoryCutoff(now), OLD_ENTRIES_DELETED_PER_SAVE);
}
