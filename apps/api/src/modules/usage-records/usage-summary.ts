import {
  USAGE_LONG_WINDOW_DAYS,
  USAGE_SCREENS_SHOWN,
  USAGE_SHORT_WINDOW_DAYS,
  usageEventNames,
  usageKind,
  type UsageSummary,
} from '@rota-ready/shared';
import type { UsageKind } from '#src/generated/prisma/client.js';
import type { DbClient } from '#src/lib/db.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function daysBefore(now: Date, days: number) {
  return new Date(now.getTime() - days * MILLISECONDS_PER_DAY);
}

type CountsSinceArguments = { kind: UsageKind; field: 'name' | 'screen'; since: Date; venueId: string | null };

async function countsSince(db: DbClient, { kind, field, since, venueId }: CountsSinceArguments) {
  const rows = await db.usageRecord.groupBy({
    by: [field],
    where: { kind, occurredAt: { gte: since }, ...(venueId && { venueId }) },
    _count: { _all: true },
  });
  return new Map(rows.map((row) => [row[field], row._count._all]));
}

type CountsInBothWindowsArguments = { kind: UsageKind; field: 'name' | 'screen'; now: Date; venueId: string | null };

async function countsInBothWindows(db: DbClient, { kind, field, now, venueId }: CountsInBothWindowsArguments) {
  const [shortWindow, longWindow] = await Promise.all([
    countsSince(db, { kind, field, since: daysBefore(now, USAGE_SHORT_WINDOW_DAYS), venueId }),
    countsSince(db, { kind, field, since: daysBefore(now, USAGE_LONG_WINDOW_DAYS), venueId }),
  ]);
  return { shortWindow, longWindow };
}

export async function summariseUsage(db: DbClient, now: Date, venueId: string | null): Promise<UsageSummary> {
  const [events, screens, venueCount] = await Promise.all([
    countsInBothWindows(db, { kind: usageKind.event, field: 'name', now, venueId }),
    countsInBothWindows(db, { kind: usageKind.page_view, field: 'screen', now, venueId }),
    venueId ? Promise.resolve(1) : db.venue.count(),
  ]);
  return {
    venueCount,
    events: usageEventNames.map((name) => ({
      name,
      last7Days: events.shortWindow.get(name) ?? 0,
      last30Days: events.longWindow.get(name) ?? 0,
    })),
    screens: [...screens.longWindow]
      .flatMap(([screen, last30Days]) =>
        screen === null ? [] : [{ screen, last7Days: screens.shortWindow.get(screen) ?? 0, last30Days }],
      )
      .toSorted((a, b) => b.last30Days - a.last30Days || a.screen.localeCompare(b.screen))
      .slice(0, USAGE_SCREENS_SHOWN),
  };
}
