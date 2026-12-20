import type { Clock } from '#src/lib/clock.js';

const WINDOW_MS = 10 * 60 * 1000;
const REPORTS_PER_WINDOW = 60;
const SWEEP_ABOVE_KEYS = 1000;

export function createStaffLinkReportLimit(clock: Clock) {
  const reportedAtByKey = new Map<string, number[]>();

  function sweep(now: number) {
    for (const [reportKey, reportedAt] of reportedAtByKey) {
      if (reportedAt.every((at) => now - at >= WINDOW_MS)) {
        reportedAtByKey.delete(reportKey);
      }
    }
  }

  return {
    tryToReport(reportKey: string): boolean {
      const now = clock.now().getTime();
      if (reportedAtByKey.size > SWEEP_ABOVE_KEYS) {
        sweep(now);
      }
      const recent = (reportedAtByKey.get(reportKey) ?? []).filter((at) => now - at < WINDOW_MS);
      const isWithinLimit = recent.length < REPORTS_PER_WINDOW;
      if (isWithinLimit) {
        recent.push(now);
      }
      reportedAtByKey.set(reportKey, recent);
      return isWithinLimit;
    },
  };
}

export type StaffLinkReportLimit = ReturnType<typeof createStaffLinkReportLimit>;

export const STAFF_LINK_REPORTS_PER_WINDOW = REPORTS_PER_WINDOW;
