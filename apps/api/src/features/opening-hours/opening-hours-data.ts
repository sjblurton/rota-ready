import type { OpeningPeriod, Weekday } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';

const TIME_OF_DAY_EPOCH = '1970-01-01T';

export function timeOfDay(time: string): Date {
  return new Date(`${TIME_OF_DAY_EPOCH}${time}:00Z`);
}

export function wallClockTime(timeOfDay: Date): string {
  return timeOfDay.toISOString().slice(11, 16);
}

export async function findOpeningPeriods(db: DbClient, departmentId: string) {
  const rows = await db.openingPeriod.findMany({
    where: { departmentId },
    orderBy: [{ weekday: 'asc' }, { opensAt: 'asc' }],
    select: { weekday: true, opensAt: true, closesAt: true },
  });
  return rows.map(({ weekday, opensAt, closesAt }) => ({
    weekday,
    opensAt: wallClockTime(opensAt),
    closesAt: wallClockTime(closesAt),
  }));
}

export async function copyOpeningPeriods(db: DbClient, fromDepartmentId: string, to: DepartmentKey) {
  const periods = await db.openingPeriod.findMany({
    where: { departmentId: fromDepartmentId },
    select: { weekday: true, opensAt: true, closesAt: true },
  });
  await db.openingPeriod.createMany({
    data: periods.map((period) => ({ ...period, venueId: to.venueId, departmentId: to.id })),
  });
}

export async function replaceOpeningPeriods(
  db: DbClient,
  department: DepartmentKey,
  weekdays: Weekday[],
  periods: OpeningPeriod[],
) {
  await db.openingPeriod.deleteMany({ where: { departmentId: department.id, weekday: { in: weekdays } } });
  await db.openingPeriod.createMany({
    data: weekdays.flatMap((weekday) =>
      periods.map(({ opensAt, closesAt }) => ({
        venueId: department.venueId,
        departmentId: department.id,
        weekday,
        opensAt: timeOfDay(opensAt),
        closesAt: timeOfDay(closesAt),
      })),
    ),
  });
}
