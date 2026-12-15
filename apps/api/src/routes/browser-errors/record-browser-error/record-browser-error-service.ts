import { apiErrorCode, type ReportBrowserError } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { MapBrowserStack } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import { saveErrorOccurrence } from '#src/modules/error-records/save-error-occurrence.js';
import { findVenueMembership } from '#src/modules/venues/venue-data.js';

export function createRecordBrowserErrorService({
  db,
  clock,
  mapBrowserStack,
}: {
  db: Db;
  clock: Clock;
  mapBrowserStack: MapBrowserStack;
}) {
  return async function recordBrowserError(
    userId: string,
    report: ReportBrowserError,
  ): Promise<{ ok: true } | Refused<'not_found'>> {
    const { stack, mapped } = await mapBrowserStack(report.stack);
    return db.$transaction(async (tx) => {
      if (report.venueId !== null && !(await findVenueMembership(tx, userId, report.venueId))) {
        return refuse(apiErrorCode.not_found);
      }
      await saveErrorOccurrence(tx, {
        ...report,
        stack,
        stackMapped: mapped,
        source: 'browser',
        userId,
        occurredAt: clock.now(),
      });
      return { ok: true };
    });
  };
}

export type RecordBrowserErrorService = ReturnType<typeof createRecordBrowserErrorService>;
