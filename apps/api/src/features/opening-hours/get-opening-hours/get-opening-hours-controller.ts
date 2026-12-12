import { openingHoursSchema } from '@rota-ready/shared';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { GetOpeningHoursService } from './get-opening-hours-service.js';

export function getOpeningHoursController(getOpeningHours: GetOpeningHoursService): DepartmentRequestHandler<object> {
  return async (_req, res) => {
    res.json(openingHoursSchema.parse(await getOpeningHours(res.locals.department)));
  };
}
