import type { OpeningPeriod, Weekday } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';

const TIME_OF_DAY_EPOCH = '1970-01-01T';

function timeOfDay(time: string): Date {
  return new Date(`${TIME_OF_DAY_EPOCH}${time}:00Z`);
}

function wallClockTime(timeOfDay: Date): string {
  return timeOfDay.toISOString().slice(11, 16);
}

export async function findOpeningPeriods(db: DbClient, venueId: string) {
  const rows = await db.openingPeriod.findMany({
    where: { venueId },
    orderBy: [{ weekday: 'asc' }, { opensAt: 'asc' }],
    select: { weekday: true, opensAt: true, closesAt: true },
  });
  return rows.map(({ weekday, opensAt, closesAt }) => ({
    weekday,
    opensAt: wallClockTime(opensAt),
    closesAt: wallClockTime(closesAt),
  }));
}

export async function replaceOpeningPeriods(
  db: DbClient,
  venueId: string,
  weekdays: Weekday[],
  periods: OpeningPeriod[],
) {
  await db.openingPeriod.deleteMany({ where: { venueId, weekday: { in: weekdays } } });
  await db.openingPeriod.createMany({
    data: weekdays.flatMap((weekday) =>
      periods.map(({ opensAt, closesAt }) => ({
        venueId,
        weekday,
        opensAt: timeOfDay(opensAt),
        closesAt: timeOfDay(closesAt),
      })),
    ),
  });
}
