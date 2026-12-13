import type { OpeningHours } from '@rota-ready/shared';
import type { Db } from '#src/lib/db.js';
import type { DepartmentKey } from '#src/modules/departments/department-data.js';
import { openingHoursOf } from '#src/modules/opening-hours/opening-hours-service.js';

export function createGetOpeningHoursService({ db }: { db: Db }) {
  return function getOpeningHours(department: DepartmentKey): Promise<OpeningHours> {
    return openingHoursOf(db, department.id);
  };
}

export type GetOpeningHoursService = ReturnType<typeof createGetOpeningHoursService>;
