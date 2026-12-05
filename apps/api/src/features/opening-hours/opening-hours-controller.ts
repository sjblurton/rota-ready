import { openingHoursRequestSchema, openingHoursSchema } from '@rota-ready/shared';
import { parseBody } from '#src/lib/http-errors.js';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { OpeningHoursService } from './opening-hours-service.js';

export function openingHoursController(openingHours: OpeningHoursService) {
  const getOpeningHours: DepartmentRequestHandler<object> = async (_req, res) => {
    res.json(openingHoursSchema.parse(await openingHours.get(res.locals.department)));
  };

  const setOpeningHours: DepartmentRequestHandler<object> = async (req, res) => {
    const request = parseBody(openingHoursRequestSchema, req.body, res);
    if (!request) return;
    res.json(openingHoursSchema.parse(await openingHours.set(res.locals.department, request)));
  };

  return { getOpeningHours, setOpeningHours };
}
