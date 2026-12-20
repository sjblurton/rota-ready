import { DATA_RETENTION_DAYS, STAFF_LINK_SCREEN, usageKind } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { StaffLinkReportLimit } from '#src/modules/staff-link-reports/staff-link-report-limit.js';
import type { LinkedStaffMember } from '#src/modules/staff-links/staff-link-service.js';
import { addUsageRecord, deleteUsageRecordsOlderThan } from '#src/modules/usage-records/usage-record-data.js';

const OLD_RECORDS_DELETED_PER_SAVE = 50;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

type CreateRecordStaffLinkPageViewServiceArguments = {
  db: Db;
  clock: Clock;
  reportLimit: StaffLinkReportLimit;
};

export function createRecordStaffLinkPageViewService({
  db,
  clock,
  reportLimit,
}: CreateRecordStaffLinkPageViewServiceArguments) {
  return async function recordStaffLinkPageView(staffMember: LinkedStaffMember): Promise<{ ok: true }> {
    if (!reportLimit.tryToReport(`page-view:${staffMember.id}`)) {
      return { ok: true };
    }
    const now = clock.now();
    const cutoff = new Date(now.getTime() - DATA_RETENTION_DAYS * MILLISECONDS_PER_DAY);
    await db.$transaction(async (tx) => {
      await addUsageRecord(tx, {
        kind: usageKind.page_view,
        name: null,
        screen: STAFF_LINK_SCREEN,
        venueId: staffMember.venueId,
        userId: null,
        plan: staffMember.venue.plan,
        occurredAt: now,
      });
      await deleteUsageRecordsOlderThan(tx, cutoff, OLD_RECORDS_DELETED_PER_SAVE);
    });
    return { ok: true };
  };
}

export type RecordStaffLinkPageViewService = ReturnType<typeof createRecordStaffLinkPageViewService>;
