import { apiErrorCode, type ReportBrowserError } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { saveErrorOccurrence } from '#src/modules/error-records/save-error-occurrence.js';
import { findVenueMembership } from '#src/modules/venues/venue-data.js';

export function createRecordBrowserErrorService({ db, clock }: { db: Db; clock: Clock }) {
  return function recordBrowserError(
    userId: string,
    report: ReportBrowserError,
  ): Promise<{ ok: true } | Refused<'not_found'>> {
    return db.$transaction(async (tx) => {
      if (report.venueId !== null && !(await findVenueMembership(tx, userId, report.venueId))) {
        return refuse(apiErrorCode.not_found);
      }
      await saveErrorOccurrence(tx, { ...report, source: 'browser', userId, occurredAt: clock.now() });
      return { ok: true };
    });
  };
}

export type RecordBrowserErrorService = ReturnType<typeof createRecordBrowserErrorService>;
