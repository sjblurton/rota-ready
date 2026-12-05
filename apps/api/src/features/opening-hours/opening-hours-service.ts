import { WEEKDAYS, type OpeningHours, type OpeningHoursRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import { changeHoursAndMoveUntilCloseShifts } from '#src/features/rota/shift-service.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { findOpeningPeriods, replaceOpeningPeriods } from './opening-hours-data.js';

async function openingHoursOf(db: DbClient, departmentId: string): Promise<OpeningHours> {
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

export function createOpeningHoursService({ db, clock }: { db: Db; clock: Clock }) {
  return {
    get(department: DepartmentKey): Promise<OpeningHours> {
      return openingHoursOf(db, department.id);
    },

    set(department: DepartmentKey, { weekdays, periods }: OpeningHoursRequest): Promise<OpeningHours> {
      const hoursOwner = { venueId: department.venueId, departmentId: department.id };
      return changeHoursAndMoveUntilCloseShifts(db, hoursOwner, clock.now(), async (tx) => {
        await replaceOpeningPeriods(tx, department, weekdays, periods);
        return openingHoursOf(tx, department.id);
      });
    },
  };
}

export type OpeningHoursService = ReturnType<typeof createOpeningHoursService>;
