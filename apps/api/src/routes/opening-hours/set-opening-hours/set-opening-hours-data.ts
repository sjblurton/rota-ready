import type { OpeningPeriod, Weekday } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { timeOfDay } from '#src/modules/opening-hours/opening-hours-data.js';

type ReplaceOpeningPeriodsArguments = { department: DepartmentKey; weekdays: Weekday[]; periods: OpeningPeriod[] };

export async function replaceOpeningPeriods(
  db: DbClient,
  { department, weekdays, periods }: ReplaceOpeningPeriodsArguments,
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
