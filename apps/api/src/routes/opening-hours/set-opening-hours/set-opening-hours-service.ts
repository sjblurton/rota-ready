import type { OpeningHours, UsualDayRequest } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import type { Db } from '#src/lib/db.js';
import type { Refused } from '#src/lib/service-result.js';
import { afterHoursChange } from '#src/modules/until-close/until-close.js';
import { lockVenueUntilCommit } from '#src/modules/venues/venue-data.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { replaceShiftNeedsOn } from '#src/modules/shift-needs/shift-need-data.js';
import { shiftNeedRolesRefusal } from '#src/modules/shift-needs/shift-need-service.js';
import { openingHoursOf } from '#src/modules/opening-hours/opening-hours-service.js';
import { replaceOpeningPeriods } from './set-opening-hours-data.js';

type CreateSetOpeningHoursServiceArguments = { db: Db; clock: Clock };

export function createSetOpeningHoursService({ db, clock }: CreateSetOpeningHoursServiceArguments) {
  return function setOpeningHours(
    department: DepartmentKey,
    { weekdays, periods, shiftNeeds }: UsualDayRequest,
  ): Promise<Refused<'not_found' | 'invalid_request'> | { ok: true; openingHours: OpeningHours }> {
    const now = clock.now();
    return db.$transaction(async (tx) => {
      await lockVenueUntilCommit(tx, department.venueId);
      const refused = await shiftNeedRolesRefusal(tx, department, shiftNeeds?.map(({ roleId }) => roleId) ?? []);
      if (refused) {
        return refused;
      }
      await replaceOpeningPeriods(tx, { department, weekdays, periods });
      if (shiftNeeds) {
        await replaceShiftNeedsOn(tx, { department, weekdays, shiftNeeds });
      }
      await afterHoursChange(tx, { venueId: department.venueId, departmentId: department.id }, now);
      return { ok: true as const, openingHours: await openingHoursOf(tx, department.id) };
    });
  };
}

export type SetOpeningHoursService = ReturnType<typeof createSetOpeningHoursService>;
