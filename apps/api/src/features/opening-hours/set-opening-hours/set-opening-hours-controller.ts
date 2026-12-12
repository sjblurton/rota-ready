import { apiErrorCode, feature, openingHoursSchema, planIncludes, usualDayRequestSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { SetOpeningHoursService } from './set-opening-hours-service.js';

export function setOpeningHoursController(setOpeningHours: SetOpeningHoursService): DepartmentRequestHandler<object> {
  return async (req, res) => {
    const request = parseBody(usualDayRequestSchema, req.body, res);
    if (!request) return;
    if (request.shiftNeeds && !planIncludes(res.locals.venue.plan, feature.shift_needs)) {
      sendError(res, apiErrorCode.not_in_plan);
      return;
    }
    const result = await setOpeningHours(res.locals.department, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(openingHoursSchema.parse(result.openingHours));
  };
}
