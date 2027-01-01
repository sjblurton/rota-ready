import { ErrorSource } from '#src/generated/prisma/client.js';
import { STAFF_LINK_SCREEN, type ReportStaffLinkError } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { MapBrowserStack } from '#src/modules/error-records/map-browser-stack/map-browser-stack.js';
import { saveErrorOccurrence } from '#src/modules/error-records/save-error-occurrence.js';
import type { AlertNewError } from '#src/modules/error-records/new-error-alert/create-new-error-alerter.js';
import type { StaffLinkReportLimit } from '#src/modules/staff-link-reports/staff-link-report-limit.js';
import { withoutStaffLinkToken } from '#src/modules/staff-link-reports/without-staff-link-token.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';

type CreateRecordStaffLinkErrorServiceArguments = {
  db: Db;
  clock: Clock;
  mapBrowserStack: MapBrowserStack;
  reportLimit: StaffLinkReportLimit;
  alertNewError: AlertNewError;
};

export function createRecordStaffLinkErrorService({
  db,
  clock,
  mapBrowserStack,
  reportLimit,
  alertNewError,
}: CreateRecordStaffLinkErrorServiceArguments) {
  return async function recordStaffLinkError(
    staffMember: LinkedStaffMember,
    token: string,
    report: ReportStaffLinkError,
  ): Promise<{ ok: true }> {
    if (!reportLimit.tryToReport(`error:${staffMember.id}`)) {
      return { ok: true };
    }
    const { stack, mapped } = await mapBrowserStack(withoutStaffLinkToken({ text: report.stack, token }));
    const newGroup = await db.$transaction((tx) =>
      saveErrorOccurrence(tx, {
        kind: report.kind,
        message: withoutStaffLinkToken({ text: report.message, token }),
        stack,
        stackMapped: mapped,
        appVersion: report.appVersion,
        browser: report.browser,
        screen: STAFF_LINK_SCREEN,
        source: ErrorSource.staff_link,
        venueId: staffMember.venueId,
        userId: null,
        occurredAt: clock.now(),
      }),
    );
    alertNewError(newGroup);
    return { ok: true };
  };
}

export type RecordStaffLinkErrorService = ReturnType<typeof createRecordStaffLinkErrorService>;
