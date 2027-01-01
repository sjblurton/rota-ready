import { ErrorSource } from '#src/generated/prisma/client.js';
import { apiErrorCode, type ReportBrowserError } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import type { MapBrowserStack } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import type { AlertNewError } from '#src/modules/error-records/new-error-alert/create-new-error-alerter.js';
import { saveErrorOccurrence } from '#src/modules/error-records/save-error-occurrence.js';
import { findVenueMembership } from '#src/modules/venues/venue-data.js';

type CreateRecordBrowserErrorServiceArguments = {
  db: Db;
  clock: Clock;
  mapBrowserStack: MapBrowserStack;
  alertNewError: AlertNewError;
};

export function createRecordBrowserErrorService({
  db,
  clock,
  mapBrowserStack,
  alertNewError,
}: CreateRecordBrowserErrorServiceArguments) {
  return async function recordBrowserError(
    userId: string,
    report: ReportBrowserError,
  ): Promise<Refused<'not_found'> | { ok: true }> {
    if (report.venueId !== null && !(await findVenueMembership(db, { userId, venueId: report.venueId }))) {
      return refuse(apiErrorCode.not_found);
    }
    const { stack, mapped } = await mapBrowserStack(report.stack);
    const newGroup = await db.$transaction((tx) =>
      saveErrorOccurrence(tx, {
        ...report,
        stack,
        stackMapped: mapped,
        source: ErrorSource.browser,
        userId,
        occurredAt: clock.now(),
      }),
    );
    alertNewError(newGroup);
    return { ok: true };
  };
}

export type RecordBrowserErrorService = ReturnType<typeof createRecordBrowserErrorService>;
