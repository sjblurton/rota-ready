import { apiErrorCode, DATA_RETENTION_DAYS, type ReportBrowserError } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { withoutEmailAddresses } from '#src/modules/error-records/error-text.js';
import { findVenueMembership } from '#src/modules/venues/venue-data.js';
import {
  addBrowserErrorOccurrence,
  deleteGroupsQuietSince,
  deleteOccurrencesOlderThan,
} from './record-browser-error-data.js';

const OLD_OCCURRENCES_DELETED_PER_SAVE = 50;
const QUIET_GROUPS_DELETED_PER_SAVE = 10;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export function createRecordBrowserErrorService({ db, clock }: { db: Db; clock: Clock }) {
  return function recordBrowserError(
    userId: string,
    report: ReportBrowserError,
  ): Promise<{ ok: true } | Refused<'not_found'>> {
    return db.$transaction(async (tx) => {
      if (report.venueId !== null && !(await findVenueMembership(tx, userId, report.venueId))) {
        return refuse(apiErrorCode.not_found);
      }
      const now = clock.now();
      const cutoff = new Date(now.getTime() - DATA_RETENTION_DAYS * MILLISECONDS_PER_DAY);
      await addBrowserErrorOccurrence(tx, {
        ...report,
        message: withoutEmailAddresses(report.message),
        stack: withoutEmailAddresses(report.stack),
        userId,
        occurredAt: now,
      });
      await deleteOccurrencesOlderThan(tx, cutoff, OLD_OCCURRENCES_DELETED_PER_SAVE);
      await deleteGroupsQuietSince(tx, cutoff, QUIET_GROUPS_DELETED_PER_SAVE);
      return { ok: true };
    });
  };
}

export type RecordBrowserErrorService = ReturnType<typeof createRecordBrowserErrorService>;
