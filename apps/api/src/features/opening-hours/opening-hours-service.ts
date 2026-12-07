import { WEEKDAYS, type OpeningHours, type UsualDayRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db, DbClient } from '#src/lib/db.js';
import type { Refused } from '#src/lib/service-result.js';
import { changeHoursAndMoveUntilCloseShifts } from '#src/features/rota/shift-service.js';
import type { DepartmentKey } from '#src/features/departments/department-data.js';
import { replaceShiftNeedsOn } from '#src/features/shift-needs/shift-need-data.js';
import { shiftNeedRolesRefusal } from '#src/features/shift-needs/shift-need-service.js';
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

    set(
      department: DepartmentKey,
      { weekdays, periods, shiftNeeds }: UsualDayRequest,
    ): Promise<{ ok: true; openingHours: OpeningHours } | Refused<'not_found' | 'invalid_request'>> {
      const hoursOwner = { venueId: department.venueId, departmentId: department.id };
      return changeHoursAndMoveUntilCloseShifts(db, hoursOwner, clock.now(), async (tx) => {
        const refused = await shiftNeedRolesRefusal(tx, department, shiftNeeds?.map(({ roleId }) => roleId) ?? []);
        if (refused) return refused;
        await replaceOpeningPeriods(tx, department, weekdays, periods);
        if (shiftNeeds) await replaceShiftNeedsOn(tx, department, weekdays, shiftNeeds);
        return { ok: true as const, openingHours: await openingHoursOf(tx, department.id) };
      });
    },
  };
}

export type OpeningHoursService = ReturnType<typeof createOpeningHoursService>;
