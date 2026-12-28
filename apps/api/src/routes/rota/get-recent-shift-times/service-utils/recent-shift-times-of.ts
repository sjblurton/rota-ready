import { formatTime, RECENT_TIMES_OFFERED, type RecentShiftTimes } from '@rota-ready/shared';
import type { Shift } from '#src/generated/prisma/client.js';

type PastShift = Pick<Shift, 'startsAt' | 'endsAt' | 'untilClose'>;

type WallClockShift = { startTime: string; endTime: string; untilClose: boolean };

function setTimesOf(shifts: WallClockShift[]) {
  const used = new Map<string, { startTime: string; endTime: string; count: number }>();
  for (const { startTime, endTime, untilClose } of shifts) {
    if (untilClose) {
      continue;
    }
    const key = `${startTime}-${endTime}`;
    used.set(key, { startTime, endTime, count: (used.get(key)?.count ?? 0) + 1 });
  }
  return [...used.values()];
}

type RecentShiftTimesOfArguments = { newestFirst: PastShift[]; own: boolean; timeZone: string };

export function recentShiftTimesOf({ newestFirst, own, timeZone }: RecentShiftTimesOfArguments): RecentShiftTimes {
  const shifts = newestFirst.map(({ startsAt, endsAt, untilClose }) => ({
    startTime: formatTime(startsAt, { timeZone }),
    endTime: formatTime(endsAt, { timeZone }),
    untilClose,
  }));
  const used = setTimesOf(shifts);
  const ranked = own ? used : used.toSorted((a, b) => b.count - a.count);
  const times = ranked
    .slice(0, RECENT_TIMES_OFFERED)
    .map(({ startTime, endTime }) => ({ startTime, endTime }))
    .toSorted((a, b) => a.startTime.localeCompare(b.startTime));
  const untilCloseShifts = shifts.filter(({ untilClose }) => untilClose);
  const closingStarts = (untilCloseShifts.length > 0 ? untilCloseShifts : times).map(({ startTime }) => startTime);
  return { own, times, closingStartTime: closingStarts.toSorted().at(-1) ?? null };
}
