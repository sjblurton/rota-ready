import { apiErrorCode, DATA_RETENTION_DAYS, memberRole, usageKind, type RecordUsage } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { findVenueMembership } from '#src/modules/venues/venue-data.js';
import { addUsageRecord, deleteUsageRecordsOlderThan } from '#src/modules/usage-records/usage-record-data.js';

const OLD_RECORDS_DELETED_PER_SAVE = 50;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

type CreateRecordUsageServiceArguments = { db: Db; clock: Clock };

export function createRecordUsageService({ db, clock }: CreateRecordUsageServiceArguments) {
  return function recordUsage(userId: string, usage: RecordUsage): Promise<Refused<'not_found'> | { ok: true }> {
    return db.$transaction(async (tx) => {
      const membership =
        usage.venueId === null ? null : await findVenueMembership(tx, { userId, venueId: usage.venueId });
      if (usage.venueId !== null && membership?.role !== memberRole.owner) {
        return refuse(apiErrorCode.not_found);
      }
      const now = clock.now();
      const cutoff = new Date(now.getTime() - DATA_RETENTION_DAYS * MILLISECONDS_PER_DAY);
      await addUsageRecord(tx, {
        kind: usage.kind,
        name: usage.kind === usageKind.event ? usage.name : null,
        screen: usage.kind === usageKind.page_view ? usage.screen : null,
        venueId: usage.venueId,
        userId,
        plan: membership?.venue.plan ?? null,
        occurredAt: now,
      });
      await deleteUsageRecordsOlderThan(tx, cutoff, OLD_RECORDS_DELETED_PER_SAVE);
      return { ok: true };
    });
  };
}

export type RecordUsageService = ReturnType<typeof createRecordUsageService>;
