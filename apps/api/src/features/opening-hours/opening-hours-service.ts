import { WEEKDAYS, type OpeningHours } from '@rota-ready/shared';
import type { DbClient } from '#src/lib/db.js';
import { findOpeningPeriods } from './opening-hours-data.js';

export async function openingHoursOf(db: DbClient, departmentId: string): Promise<OpeningHours> {
  const periods = await findOpeningPeriods(db, departmentId);
  return {
    days: WEEKDAYS.map((weekday) => ({
      weekday,
      periods: periods
        .filter((period) => period.weekday === weekday)
        .map(({ opensAt, closesAt }) => ({ opensAt, closesAt })),
    })),
  };
}
