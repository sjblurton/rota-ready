import { departmentSchema, newDepartmentSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { AddDepartmentService } from './add-department-service.js';

export function addDepartmentController(addDepartment: AddDepartmentService): VenueRequestHandler<object> {
  return async (req, res) => {
    const request = parseBody(newDepartmentSchema, req.body, res);
    if (!request) return;
    const result = await addDepartment(res.locals.venue.id, request);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(departmentSchema.parse(result.department));
  };
}
